jest.mock("@medusajs/framework/workflows-sdk",()=>({createStep:(_n:string,invoke:unknown,compensate:unknown)=>({invoke,compensate}),StepResponse:class {constructor(public output:unknown,public compensation?:unknown){}}}))
jest.mock("../../modules/buckydrop",()=>({BUCKYDROP_MODULE:"buckydrop"}))
import {SPEZIAL_SUPPLIER_PRODUCTS,planSpezialMappings,auditSpezialMappings,SPEZIAL_US_TO_EU} from '../spezial-supplier-mapping'
import {prepareSpezialMappingsStep,createSpezialMappingsStep,updateSpezialMappingsStep,verifySpezialMappingsStep} from '../../workflows/steps/map-spezial-suppliers'
const prepare:any=prepareSpezialMappingsStep,create:any=createSpezialMappingsStep,update:any=updateSpezialMappingsStep,verify:any=verifySpezialMappingsStep
function fixture(){
 const products=SPEZIAL_SUPPLIER_PRODUCTS.map(p=>({id:p.handle,handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:title,title,sku}))}))
 const saved=new Map<string,any>();const svc={listBuckyDropVariantMaps:jest.fn(async f=>[...saved.values()].filter(r=>f.variant_id.includes(r.variant_id))),createBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={id:`map-${r.variant_id}`,...r};saved.set(v.id,v);return v})),updateBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={...saved.get(r.id),...r};saved.set(r.id,v);return v})),deleteBuckyDropVariantMaps:jest.fn(async ids=>ids.forEach(id=>saved.delete(id)))}
 return {products,saved,svc,context:{container:{resolve:key=>key==='buckydrop'?svc:{graph:async()=>({data:products})}}}}
}
async function execute(context){const {output:plan}=await prepare.invoke({},context);const c=await create.invoke(plan,context);const u=await update.invoke({plan,created:c.output},context);const v=await verify.invoke({plan,created:c.output,updated:u.output},context);return {plan,c,u,v}}
it('uses the supplied chart and current display sizes rather than outdated SKU suffixes',()=>{
 const p=fixture().products,plan=planSpezialMappings(p)
 expect(plan.rows).toHaveLength(14);expect(plan.skipped).toEqual([{variant_id:'M 3.5 / W 5',code:'IF6490',eu:'35.5'}])
 expect(p[0].variants.find(v=>v.title==='M 4 / W 5.5')?.sku).toBe('MUSEADIDASIF6490M5W6')
 expect(plan.rows.find(r=>r.variant_id==='M 4 / W 5.5')).toMatchObject({sku_code:'124405576373',cost_cny:158,spu_code:'7313010739',active:true})
 expect(plan.rows.find(r=>r.variant_id==='M 5 / W 6.5')?.supplier_attribute).toContain('EU 37')
 expect(plan.rows.find(r=>r.variant_id==='M 8 / W 9.5')?.supplier_attribute).toContain('EU 41')
 expect(SPEZIAL_US_TO_EU['11']).toBe('45')
 expect(auditSpezialMappings(plan,plan.rows).verified).toBe(true)
 expect(auditSpezialMappings(plan,plan.rows.slice(1)).verified).toBe(false)
})
it('rejects changed identity, invalid size pairs and accidentally included NZ-stock siblings',()=>{
 const p=fixture().products;expect(planSpezialMappings([...p,{...p[0],handle:p[0].handle+'-if6490-nz-stock-clearance'}]).rows).toHaveLength(14)
 p[0].external_id='wrong';expect(()=>planSpezialMappings(p)).toThrow('code mismatch')
 const q=fixture().products;q[0].variants[0].title='M 4 / W 6';expect(()=>planSpezialMappings(q)).toThrow('US size')
})
it('is idempotent and restores previous supplier details on rollback',async()=>{
 const {context,saved,svc}=fixture();const first=await execute(context);expect(first.v.output).toMatchObject({verified:true,matching_active:14,created:14,updated:0})
 expect((await execute(context)).v.output).toMatchObject({created:0,updated:0});expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
 const old={...saved.get(first.c.output[0]),sku_code:'old',spu_code:'old-item',product_link:null};saved.set(old.id,old)
 const next=await execute(context);expect(next.u.output).toHaveLength(1);await update.compensate(next.u.compensation,context);expect(saved.get(old.id)).toEqual(old)
 await create.compensate(first.c.compensation,context);expect(saved.size).toBe(0)
})
