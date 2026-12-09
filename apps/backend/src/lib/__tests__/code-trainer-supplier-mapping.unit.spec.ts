jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name:string, invoke:unknown, compensate:unknown) => ({invoke,compensate}),
  StepResponse: class { constructor(public output:unknown,public compensation?:unknown) {} },
}))
jest.mock("../../modules/buckydrop",()=>({BUCKYDROP_MODULE:"buckydrop"}))
import { CODE_TRAINER_PRODUCTS, planCodeTrainerMappings, auditCodeTrainerMappings, trainerEuSize } from '../code-trainer-supplier-mapping'
import { prepareCodeTrainerMappingsStep,createCodeTrainerMappingsStep,updateCodeTrainerMappingsStep,verifyCodeTrainerMappingsStep } from '../../workflows/steps/map-code-trainer-suppliers'
const prepare:any=prepareCodeTrainerMappingsStep,create:any=createCodeTrainerMappingsStep,update:any=updateCodeTrainerMappingsStep,verify:any=verifyCodeTrainerMappingsStep
function fixture() {
 const products=CODE_TRAINER_PRODUCTS.map(p=>({id:p.handle,handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).filter(([,sku])=>!!sku).map(([title,sku])=>({id:`${p.code}:${title}`,title,sku}))}))
 const saved=new Map<string,any>()
 const svc={listBuckyDropVariantMaps:jest.fn(async f=>[...saved.values()].filter(r=>f.variant_id.includes(r.variant_id))),createBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={id:`map-${r.variant_id}`,...r};saved.set(v.id,v);return v})),updateBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={...saved.get(r.id),...r};saved.set(v.id,v);return v})),deleteBuckyDropVariantMaps:jest.fn(async ids=>ids.forEach(id=>saved.delete(id)))}
 const context={container:{resolve:key=>key==='buckydrop'?svc:{graph:async()=>({data:products})}}}
 return {products,saved,svc,context}
}
async function execute(context) {
 const {output:plan}=await prepare.invoke({},context);const created=await create.invoke(plan,context);const updated=await update.invoke({plan,created:created.output},context);const verified=await verify.invoke({plan,created:created.output,updated:updated.output},context)
 return {plan,created,updated,verified}
}
it('maps exact codes, converts Nike US sizes, and writes exact EU remarks for grouped SKUs',()=>{
 const plan=planCodeTrainerMappings(fixture().products)
 expect(CODE_TRAINER_PRODUCTS.filter(p=>p.family==='nb530')).toHaveLength(25)
 expect(CODE_TRAINER_PRODUCTS.filter(p=>p.family==='p6000')).toHaveLength(86)
 expect(plan.rows).toHaveLength(1611);expect(plan.skipped).toHaveLength(132)
 expect(plan.rows.find(r=>r.variant_id==='MR530SG:36')).toMatchObject({sku_code:'132132577691',cost_cny:99})
 expect(plan.rows.find(r=>r.variant_id==='MR530SG:36')?.supplier_attribute).toContain('SIZE REMARK: EU 36')
 expect(plan.rows.find(r=>r.variant_id==='MR530SG:39.5')?.sku_code).toBe('132132577693')
 expect(plan.rows.find(r=>r.variant_id==='FN7509-029:M 5 / W 6.5')).toMatchObject({sku_code:'132132915021',cost_cny:170})
 expect(plan.rows.find(r=>r.variant_id==='FN7509-029:M 5 / W 6.5')?.supplier_attribute).toContain('SIZE REMARK: EU 37.5')
 expect(plan.rows.find(r=>r.variant_id==='FN7509-029:M 8 / W 9.5')?.sku_code).toBe('132132915027')
 expect(trainerEuSize('p6000','M 13 / W 14.5')).toBe('47.5')
 expect(()=>trainerEuSize('p6000','M 8 / W 10')).toThrow('US size')
})
it('honours colour size limits even when the global SKU table includes larger sizes; never guesses code typos',()=>{
 const plan=planCodeTrainerMappings(fixture().products)
 expect(plan.skipped.find(r=>r.variant_id==='GR530EC:41.5')?.reason).toBe('outside_supplier_colour_size_range')
 expect(plan.rows.some(r=>r.variant_id==='GR530EC:41.5')).toBe(false)
 for(const code of ['MR530KMW','IO3496-001','IO1904-104']) expect(CODE_TRAINER_PRODUCTS.some(p=>p.code===code)).toBe(false)
 const p=fixture().products;p[0].external_id='wrong';expect(()=>planCodeTrainerMappings(p)).toThrow('code mismatch')
 const q=fixture().products;q[0].variants[0].sku='wrong';expect(()=>planCodeTrainerMappings(q)).toThrow('identity changed')
})
it('is idempotent, verifies saved mappings, and preserves other suppliers for unsupported sizes',async()=>{
 const {context,saved,svc}=fixture();const plan=planCodeTrainerMappings(fixture().products)
 const old={id:'existing-gap',variant_id:plan.skipped[0].variant_id,platform:'WD',spu_code:'another-supplier',active:true};saved.set(old.id,old)
 const first=await execute(context);expect(first.verified.output).toMatchObject({verified:true,matching_active:1611,created:1611,updated:0})
 expect((await execute(context)).verified.output).toMatchObject({created:0,updated:0})
 expect(saved.get(old.id)).toEqual(old);expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
 expect(auditCodeTrainerMappings(first.plan,[...saved.values()].filter(r=>r.variant_id!==first.plan.rows[0].variant_id)).verified).toBe(false)
})
it('restores previous values and removes only new rows on compensation',async()=>{
 const {context,saved}=fixture();const first=await execute(context)
 const old={...saved.get(first.created.output[0]),sku_code:'old-sku',product_link:null};saved.set(old.id,old)
 const next=await execute(context);expect(next.updated.output).toHaveLength(1)
 await update.compensate(next.updated.compensation,context);expect(saved.get(old.id)).toEqual(old)
 await create.compensate(first.created.compensation,context);expect(saved.size).toBe(0)
})
