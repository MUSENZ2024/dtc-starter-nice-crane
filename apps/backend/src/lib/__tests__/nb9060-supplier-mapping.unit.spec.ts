jest.mock("@medusajs/framework/workflows-sdk",()=>({createStep:(_n:string,invoke:unknown,compensate:unknown)=>({invoke,compensate}),StepResponse:class {constructor(public output:unknown,public compensation?:unknown){}}}))
jest.mock("../../modules/buckydrop",()=>({BUCKYDROP_MODULE:"buckydrop"}))
import {NB9060_SUPPLIER_PRODUCTS,planNb9060Mappings,auditNb9060Mappings} from '../nb9060-supplier-mapping'
import {prepareNb9060MappingsStep,createNb9060MappingsStep,updateNb9060MappingsStep,verifyNb9060MappingsStep} from '../../workflows/steps/map-nb9060-suppliers'
const prepare:any=prepareNb9060MappingsStep,create:any=createNb9060MappingsStep,update:any=updateNb9060MappingsStep,verify:any=verifyNb9060MappingsStep
function fixture(){
 const products=NB9060_SUPPLIER_PRODUCTS.map(p=>({id:p.product_id,handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:p.variant_ids[title],title,sku}))}))
 const saved=new Map<string,any>();const svc={listBuckyDropVariantMaps:jest.fn(async (f,options:{take:number})=>[...saved.values()].filter(r=>f.variant_id.includes(r.variant_id))),createBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={id:`map-${r.variant_id}`,...r};saved.set(v.id,v);return v})),updateBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={...saved.get(r.id),...r};saved.set(r.id,v);return v})),deleteBuckyDropVariantMaps:jest.fn(async ids=>ids.forEach(id=>saved.delete(id)))}
 return {products,saved,svc,context:{container:{resolve:key=>key==='buckydrop'?svc:{graph:async()=>({data:products})}}}}
}
async function execute(context){const {output:plan}=await prepare.invoke({},context);const c=await create.invoke(plan,context);const u=await update.invoke({plan,created:c.output},context);const v=await verify.invoke({plan,created:c.output,updated:u.output},context);return {plan,c,u,v}}
it('maps exact 9060 codes and supplier sizes with remarks for bundled small sizes',()=>{
 const products=fixture().products,plan=planNb9060Mappings(products)
 expect(plan.rows).toHaveLength(1560);expect(plan.skipped).toHaveLength(104)
 const e=NB9060_SUPPLIER_PRODUCTS.find(p=>p.code==='U9060ETN')!
 const small=plan.rows.find(r=>r.variant_id===e.variant_ids['36'])!
 expect(small).toMatchObject({sku_code:'132132617339',spu_code:'7875770871',platform:'WD',cost_cny:140})
 expect(small.supplier_attribute).toContain('SIZE REMARK: U9060ETN ship EU 36;')
 expect(plan.rows.find(r=>r.variant_id===e.variant_ids['40'])?.sku_code).toBe('132132617341')
 expect(auditNb9060Mappings(plan,plan.rows).verified).toBe(true)
 expect(auditNb9060Mappings(plan,plan.rows.slice(1)).verified).toBe(false)
})
it('does not substitute 47 for 47.5, map ambiguous codes or touch unrelated products',()=>{
 const p=fixture().products,plan=planNb9060Mappings(p)
 expect(new Set(plan.skipped.map(s=>s.eu))).toEqual(new Set(['47.5']))
 expect(NB9060_SUPPLIER_PRODUCTS.some(p=>['U9060FRL','U9060JF'].includes(p.code))).toBe(false)
 expect(planNb9060Mappings([...p,{...p[0],handle:'nz-stock-clearance'}]).rows).toHaveLength(1560)
 const unrelated={variant_id:plan.skipped[0].variant_id,spu_code:'other',active:true}
 expect(auditNb9060Mappings(plan,[...plan.rows,unrelated]).verified).toBe(true)
 expect(auditNb9060Mappings(plan,[...plan.rows,{...unrelated,spu_code:plan.skipped[0].item_id}]).verified).toBe(false)
})
it('rejects changed product and variant identities',()=>{
 const p=fixture().products;p[0].id='wrong';expect(()=>planNb9060Mappings(p)).toThrow('code mismatch')
 const q=fixture().products;q[0].variants[0].sku='wrong';expect(()=>planNb9060Mappings(q)).toThrow('SKU mismatch')
})
it('is idempotent and compensates changed supplier details',async()=>{
 const {context,saved,svc}=fixture();const first=await execute(context)
 expect(first.v.output).toMatchObject({verified:true,created:1560,updated:0})
 expect((await execute(context)).v.output).toMatchObject({created:0,updated:0})
 expect(svc.listBuckyDropVariantMaps.mock.calls.every(c=>c[1].take>=1664)).toBe(true)
 const old={...saved.get(first.c.output[0]),sku_code:'old',spu_code:'old-item',cost_cny:99};saved.set(old.id,old)
 const next=await execute(context);expect(next.u.output).toHaveLength(1)
 await update.compensate(next.u.compensation,context);expect(saved.get(old.id)).toEqual(old)
 await create.compensate(first.c.compensation,context);expect(saved.size).toBe(0)
})
