jest.mock("@medusajs/framework/workflows-sdk",()=>({createStep:(_n:string,invoke:unknown,compensate:unknown)=>({invoke,compensate}),StepResponse:class {constructor(public output:unknown,public compensation?:unknown){}}}))
jest.mock("../../modules/buckydrop",()=>({BUCKYDROP_MODULE:"buckydrop"}))
import {BOSTON_REPLACEMENT_SUPPLIER_PRODUCTS,planBostonReplacementMappings,auditBostonReplacementMappings} from '../boston-replacement-supplier-mapping'
import {prepareBostonReplacementMappingsStep,createBostonReplacementMappingsStep,updateBostonReplacementMappingsStep,verifyBostonReplacementMappingsStep} from '../../workflows/steps/map-boston-replacement-suppliers'
const prepare:any=prepareBostonReplacementMappingsStep,create:any=createBostonReplacementMappingsStep,update:any=updateBostonReplacementMappingsStep,verify:any=verifyBostonReplacementMappingsStep
function fixture(){
 const products=BOSTON_REPLACEMENT_SUPPLIER_PRODUCTS.map(p=>({id:p.product_id,handle:p.handle,external_id:p.external_id,variants:Object.entries(p.variant_skus).map(([title,sku])=>({id:p.variant_ids[title],title,sku}))}))
 const saved=new Map<string,any>();const svc={listBuckyDropVariantMaps:jest.fn(async f=>[...saved.values()].filter(r=>f.variant_id.includes(r.variant_id))),createBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={id:`map-${r.variant_id}`,...r};saved.set(v.id,v);return v})),updateBuckyDropVariantMaps:jest.fn(async rows=>rows.map(r=>{const v={...saved.get(r.id),...r};saved.set(r.id,v);return v})),deleteBuckyDropVariantMaps:jest.fn(async ids=>ids.forEach(id=>saved.delete(id)))}
 return {products,saved,svc,context:{container:{resolve:key=>key==='buckydrop'?svc:{graph:async()=>({data:products})}}}}
}
async function execute(context){const {output:plan}=await prepare.invoke({},context);const c=await create.invoke(plan,context);const u=await update.invoke({plan,created:c.output},context);const v=await verify.invoke({plan,created:c.output,updated:u.output},context);return {plan,c,u,v}}
it('uses verified replacement SKU IDs with unchanged MUSE IDs and EU sizes',()=>{
 const p=fixture().products,plan=planBostonReplacementMappings(p)
 expect(plan.rows).toHaveLength(91);expect(plan.skipped).toEqual([])
 const taupe=p.find(p=>p.handle.endsWith('suede-taupe'))!,sand=p.find(p=>p.handle.endsWith('suede-sand'))!
 expect(plan.rows.find(r=>r.variant_id===taupe.variants.find(v=>v.title==='44')!.id)).toMatchObject({sku_code:'6106465222109',spu_code:'981626386113',cost_cny:85,platform:'ALIBABA'})
 expect(plan.rows.find(r=>r.variant_id===sand.variants.find(v=>v.title==='38')!.id)?.sku_code).toBe('6007031849999')
 expect(auditBostonReplacementMappings(plan,plan.rows).verified).toBe(true)
 expect(auditBostonReplacementMappings(plan,plan.rows.slice(1)).verified).toBe(false)
})
it('preserves Faded Khaki and rejects changed product or variant identity',()=>{
 const p=fixture().products;expect(planBostonReplacementMappings([...p,{...p[0],handle:'birkenstock-boston-soft-footbed-suede-faded-khaki'}]).rows).toHaveLength(91)
 p[0].id='wrong';expect(()=>planBostonReplacementMappings(p)).toThrow('code mismatch')
 const q=fixture().products;q[0].variants[0].id='new-id';expect(()=>planBostonReplacementMappings(q)).toThrow('SKU mismatch')
})
it('is idempotent and restores previous supplier details on rollback',async()=>{
 const {context,saved,svc}=fixture();const first=await execute(context);expect(first.v.output).toMatchObject({verified:true,matching_active:91,created:91,updated:0})
 expect((await execute(context)).v.output).toMatchObject({created:0,updated:0});expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
 const old={...saved.get(first.c.output[0]),sku_code:'old',spu_code:'old-item',product_link:null};saved.set(old.id,old)
 const next=await execute(context);expect(next.u.output).toHaveLength(1);await update.compensate(next.u.compensation,context);expect(saved.get(old.id)).toEqual(old)
 await create.compensate(first.c.compensation,context);expect(saved.size).toBe(0)
})
