jest.mock("@medusajs/framework/workflows-sdk",()=>({createStep:(_n:string,invoke:unknown,compensate:unknown)=>({invoke,compensate}),StepResponse:class {constructor(public output:unknown,public compensation?:unknown){}}}))
jest.mock("../../modules/buckydrop",()=>({BUCKYDROP_MODULE:"buckydrop"}))
import {GEL1130_SUPPLIER_PRODUCTS,planGel1130Mappings,auditGel1130Mappings,GEL1130_US_TO_EU} from '../gel1130-supplier-mapping'
import {prepareGel1130MappingsStep,createGel1130MappingsStep,updateGel1130MappingsStep,verifyGel1130MappingsStep} from '../../workflows/steps/map-gel1130-suppliers'
const prepare:any=prepareGel1130MappingsStep,create:any=createGel1130MappingsStep,update:any=updateGel1130MappingsStep,verify:any=verifyGel1130MappingsStep
function fixture(){
 const products=GEL1130_SUPPLIER_PRODUCTS.map(p=>({id:p.handle,handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:p.handle+":"+title,title,sku}))}))
 const saved=new Map<string,any>();const svc={listBuckyDropVariantMaps:jest.fn(async f=>[...saved.values()].filter(r=>f.variant_id.includes(r.variant_id))),createBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={id:`map-${r.variant_id}`,...r};saved.set(v.id,v);return v})),updateBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={...saved.get(r.id),...r};saved.set(r.id,v);return v})),deleteBuckyDropVariantMaps:jest.fn(async ids=>ids.forEach(id=>saved.delete(id)))}
 return {products,saved,svc,context:{container:{resolve:key=>key==='buckydrop'?svc:{graph:async()=>({data:products})}}}}
}
async function execute(context){const {output:plan}=await prepare.invoke({},context);const c=await create.invoke(plan,context);const u=await update.invoke({plan,created:c.output},context);const v=await verify.invoke({plan,created:c.output,updated:u.output},context);return {plan,c,u,v}}
it('matches exact supplier sizes without rounding and uses the ASICS-specific conversion',()=>{
 const p=fixture().products,plan=planGel1130Mappings(p)
 expect(plan.rows).toHaveLength(78);expect(plan.skipped).toHaveLength(56)
 const first=p.find(p=>p.handle.includes('1201a906-001'))!
 expect(plan.rows.find(r=>r.variant_id===first.handle+':36')).toMatchObject({sku_code:'132220908635',cost_cny:140,spu_code:'7875859629',active:true})
 expect(plan.skipped.some(r=>r.eu==='37.5')).toBe(true)
 expect(plan.rows.some(r=>r.supplier_attribute?.includes('EU 37.5'))).toBe(false)
 expect(GEL1130_US_TO_EU['6']).toBe('39');expect(GEL1130_US_TO_EU['8']).toBe('41.5');expect(GEL1130_US_TO_EU['9.5']).toBe('43.5')
 expect(auditGel1130Mappings(plan,plan.rows).verified).toBe(true)
 expect(auditGel1130Mappings(plan,plan.rows.slice(1)).verified).toBe(false)
 const unrelated={variant_id:plan.skipped[0].variant_id,active:true,spu_code:'another-supplier'}
 expect(auditGel1130Mappings(plan,[...plan.rows,unrelated]).verified).toBe(true)
 expect(auditGel1130Mappings(plan,[...plan.rows,{...unrelated,spu_code:'7875859629'}]).verified).toBe(false)
})
it('rejects identity or size drift and ignores unrelated siblings',()=>{
 const p=fixture().products;expect(planGel1130Mappings([...p,{...p[0],handle:p[0].handle+'-nz-stock-clearance'}]).rows).toHaveLength(78)
 p[0].external_id='wrong';expect(()=>planGel1130Mappings(p)).toThrow('code mismatch')
 const q=fixture().products;q[0].variants[0].title='M 4 / W 6';expect(()=>planGel1130Mappings(q)).toThrow('US size')
})
it('is idempotent and restores previous supplier details on rollback',async()=>{
 const {context,saved,svc}=fixture();const first=await execute(context);expect(first.v.output).toMatchObject({verified:true,matching_active:78,created:78,updated:0})
 expect((await execute(context)).v.output).toMatchObject({created:0,updated:0});expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
 const old={...saved.get(first.c.output[0]),sku_code:'old',spu_code:'old-item',product_link:null};saved.set(old.id,old)
 const next=await execute(context);expect(next.u.output).toHaveLength(1);await update.compensate(next.u.compensation,context);expect(saved.get(old.id)).toEqual(old)
 await create.compensate(first.c.compensation,context);expect(saved.size).toBe(0)
})
