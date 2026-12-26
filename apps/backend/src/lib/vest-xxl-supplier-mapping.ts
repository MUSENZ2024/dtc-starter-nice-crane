import source from "./data/vest-xxl-supplier-mapping.json"
import { sameShoxMap, type ShoxMap } from "./shox-supplier-mapping"
export const VEST_XXL_SUPPLIER_PRODUCTS = source.products
export type VestXxlMap = ShoxMap
export type VestXxlUnavailable = { variant_id: string }
export function planVestXxlMappings(products: {id:string;handle:string;external_id?:string|null;variants?:({id:string;title:string;sku?:string|null}|null)[]|null}[]) {
 const rows: VestXxlMap[] = []
 for(const entry of source.products){
  const matches=products.filter(p=>p.handle===entry.handle)
  if(matches.length!==1 || matches[0].id!==entry.product_id || matches[0].external_id!==entry.external_id)throw new Error(`Vest XXL product identity changed: ${entry.handle}`)
  const variants=(matches[0].variants??[]).filter(v=>v?.id===entry.variant_id)
  if(variants.length!==1 || variants[0]!.sku!==entry.variant_sku || variants[0]!.title!==entry.variant_title)throw new Error(`Vest XXL variant identity changed: ${entry.variant_id}`)
  rows.push({variant_id:entry.variant_id,platform:"WD",spu_code:source.item_id,sku_code:entry.supplier_sku,product_link:source.product_link,supplier_attribute:`${entry.supplier_colour} / ${entry.supplier_size} / HD (MUSE XXL)`,cost_cny:entry.cost_cny,active:true})
 }
 if(rows.length!==source.expected_mapped_variants)throw new Error("Vest XXL coverage changed")
 return {rows,skipped:[] as VestXxlUnavailable[]}
}
export const sameVestXxlMap=sameShoxMap
export function auditVestXxlMappings(plan:ReturnType<typeof planVestXxlMappings>,stored:object[]){
 const byVariant=new Map(stored.map(r=>[r['variant_id'],r]))
 const mismatched=plan.rows.filter(r=>!byVariant.has(r.variant_id)||!sameVestXxlMap(byVariant.get(r.variant_id)!,r))
 return {verified:!mismatched.length,products:source.products.length,expected:plan.rows.length,matching_active:plan.rows.length-mismatched.length,mismatched_variant_ids:mismatched.map(r=>r.variant_id),unavailable:[],unsupported_active:[]}
}
