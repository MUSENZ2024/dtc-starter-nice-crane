jest.mock("@medusajs/framework/workflows-sdk",()=>({createStep:(_n:string,invoke:unknown,compensate:unknown)=>({invoke,compensate}),StepResponse:class {constructor(public output:unknown,public compensation?:unknown){}}}))
jest.mock("../../modules/buckydrop",()=>({BUCKYDROP_MODULE:"buckydrop"}))
import {ADDITIONAL_SUPPLIER_PRODUCTS,planAdditionalMappings,auditAdditionalMappings} from '../additional-supplier-mapping'
import {prepareAdditionalMappingsStep,createAdditionalMappingsStep,updateAdditionalMappingsStep,verifyAdditionalMappingsStep} from '../../workflows/steps/map-additional-suppliers'
const prepare:any=prepareAdditionalMappingsStep,create:any=createAdditionalMappingsStep,update:any=updateAdditionalMappingsStep,verify:any=verifyAdditionalMappingsStep
function fixture(){
 const products=ADDITIONAL_SUPPLIER_PRODUCTS.map(p=>({id:p.product_id,handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:p.variant_ids[title],title,sku}))}))
 const saved=new Map<string,any>();const svc={listBuckyDropVariantMaps:jest.fn(async (f,options:{take:number})=>[...saved.values()].filter(r=>f.variant_id.includes(r.variant_id))),createBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={id:`map-${r.variant_id}`,...r};saved.set(v.id,v);return v})),updateBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={...saved.get(r.id),...r};saved.set(r.id,v);return v})),deleteBuckyDropVariantMaps:jest.fn(async ids=>ids.forEach(id=>saved.delete(id)))}
 return {products,saved,svc,context:{container:{resolve:key=>key==='buckydrop'?svc:{graph:async()=>({data:products})}}}}
}
async function execute(context){const {output:plan}=await prepare.invoke({},context);const c=await create.invoke(plan,context);const u=await update.invoke({plan,created:c.output},context);const v=await verify.invoke({plan,created:c.output,updated:u.output},context);return {plan,c,u,v}}
it('uses exact supplier codes, grouped size remarks and per-size Milano prices',()=>{
 const p=fixture().products,plan=planAdditionalMappings(p)
 expect(plan.rows).toHaveLength(1269);expect(plan.skipped).toHaveLength(44)
 function row(handle:string,title:string){const product=p.find(p=>p.handle===handle)!;return plan.rows.find(r=>r.variant_id===product.variants.find(v=>v.title===title)!.id)}
 expect(row('adidas-samba-og-black-wonder-white-ie5836-je5836','M 4 / W 5.5')).toMatchObject({spu_code:'7878828148',sku_code:'132132511895',cost_cny:170})
 expect(row('asics-gel-kayano-14-white-simply-taupe','36')).toMatchObject({sku_code:'132132691983',cost_cny:140})
 expect(row('asics-gel-kayano-14-white-simply-taupe','36')!.supplier_attribute).toContain('SIZE REMARK: 1202A056-110 ship EU 36;')
 expect(row('asics-onitsuka-tiger-mexico-66-1183c076-256','40')).toMatchObject({sku_code:'132132645979',cost_cny:110})
 expect(row('birkenstock-milano-birko-flor-black','40')).toMatchObject({sku_code:'5619748106723',cost_cny:145})
 expect(row('birkenstock-milano-birko-flor-black','44')).toMatchObject({sku_code:'5619748106727',cost_cny:155})
 expect(auditAdditionalMappings(plan,plan.rows).verified).toBe(true)
 expect(auditAdditionalMappings(plan,plan.rows.slice(1)).verified).toBe(false)
})
it('keeps remaining missing sizes unmapped and preserves unrelated products',()=>{
 const p=fixture().products,plan=planAdditionalMappings(p)
 expect(plan.skipped.filter(v=>v.code==='JE5836').map(v=>v.eu).sort()).toEqual(['35.5'])
 expect(plan.skipped.filter(v=>v.code==='1183C076-256').map(v=>v.eu).sort()).toEqual([])
 expect(plan.skipped.filter(v=>v.code==='MILANO-BLACK').map(v=>v.eu)).toEqual(['45'])
 expect(plan.skipped.filter(v=>v.code==='1202A056-110').map(v=>v.eu).sort()).toEqual([])
 expect(planAdditionalMappings([...p,{...p[0],handle:'local-nz-stock'}]).rows).toHaveLength(1269)
 const old={variant_id:plan.skipped[0].variant_id,active:true,spu_code:'another-source'}
 expect(auditAdditionalMappings(plan,[...plan.rows,old]).verified).toBe(true)
 expect(auditAdditionalMappings(plan,[...plan.rows,{...old,spu_code:plan.skipped[0].item_id}]).verified).toBe(false)
})
it('rejects changed product, variant, SKU or size identity',()=>{
 for(const field of ['id','external_id']){const p=fixture().products;p[0][field]='wrong';expect(()=>planAdditionalMappings(p)).toThrow('code mismatch')}
 for(const field of ['id','sku','title']){const p=fixture().products;p[0].variants[0][field]='wrong';expect(()=>planAdditionalMappings(p)).toThrow()}
})
it('is idempotent and restores previous supplier details on rollback',async()=>{
 const {context,saved,svc}=fixture();const first=await execute(context);expect(first.v.output).toMatchObject({verified:true,matching_active:1269,created:1269,updated:0})
 expect((await execute(context)).v.output).toMatchObject({created:0,updated:0});expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
 expect(svc.listBuckyDropVariantMaps.mock.calls.every(c=>c[1].take>=1313)).toBe(true)
 const old={...saved.get(first.c.output[0]),sku_code:'old',spu_code:'old-item',product_link:null,cost_cny:99};saved.set(old.id,old)
 const next=await execute(context);expect(next.u.output).toHaveLength(1);await update.compensate(next.u.compensation,context);expect(saved.get(old.id)).toEqual(old)
 await create.compensate(first.c.compensation,context);expect(saved.size).toBe(0)
})

it('applies only merchant-approved website-to-supplier size substitutions',()=>{
 const products=fixture().products,plan=planAdditionalMappings(products)
 for(const [family,from,to] of [['samba','37','37.5'],['samba','36.5','36'],['kayano14','37.5','38'],['kayano14','39.5','39'],['mexico66','38.5','39'],['mexico66','36.5','36']]){
  for(const e of ADDITIONAL_SUPPLIER_PRODUCTS.filter(p=>p.family===family)){
   const title=Object.keys(e.variant_eus).find(t=>e.variant_eus[t]===from)!
   const row=plan.rows.find(r=>r.variant_id===e.variant_ids[title])!
   expect(row.sku_code).toBe(e.supplier_sizes[to].sku)
   expect(row.supplier_attribute).toContain(`EU ${to} (MUSE EU ${from})`)
   if(e.supplier_sizes[to].remark)expect(row.supplier_attribute).toContain(`ship EU ${to};`)
  }
 }
})
