import source from "./data/code-trainer-supplier-mapping.json"
import type { AdrianProduct, AdrianMap } from "./adrian-supplier-mapping"
export const CODE_TRAINER_PRODUCTS = source.products
export const CODE_TRAINER_EXPECTED = source.expected_mapped_variants
export const CODE_TRAINER_UNAVAILABLE = source.expected_unavailable_variants
// Merchant-supplied Nike chart: customer US men's size -> supplier EU size.
export const NIKE_US_TO_EU: Record<string,string> = {
  "3.5":"35.5", "4":"36", "4.5":"36.5", "5":"37.5", "5.5":"38", "6":"38.5", "6.5":"39",
  "7":"40", "7.5":"40.5", "8":"41", "8.5":"42", "9":"42.5", "9.5":"43", "10":"44",
  "10.5":"44.5", "11":"45", "11.5":"45.5", "12":"46", "12.5":"47", "13":"47.5",
}
export type CodeTrainerMap = AdrianMap
export type CodeTrainerUnavailable = {variant_id:string;code:string;eu:string;item_id:string;reason:string}
export function trainerEuSize(family:string, title:string) {
  if (family === "nb530") {
    if (!/^\d+(?:\.5)?$/.test(title)) throw new Error(`Unrecognized NB EU size: ${title}`)
    return title
  }
  const m = /^M (\d+(?:\.5)?) \/ W (\d+(?:\.5)?)$/.exec(title)
  if (!m || Number(m[2]) !== Number(m[1])+1.5 || !NIKE_US_TO_EU[m[1]]) throw new Error(`Unrecognized Nike US size: ${title}`)
  return NIKE_US_TO_EU[m[1]]
}
export function planCodeTrainerMappings(products:AdrianProduct[]) {
  const rows:CodeTrainerMap[] = [], skipped:CodeTrainerUnavailable[] = []
  for (const entry of CODE_TRAINER_PRODUCTS) {
    const matches = products.filter(p=>p.handle === entry.handle)
    if (matches.length !== 1 || matches[0].external_id !== entry.external_id || !entry.external_id.endsWith(`-${entry.code}`)) throw new Error(`Trainer product code mismatch: ${entry.handle}`)
    const seen = new Set<string>()
    for (const v of matches[0].variants ?? []) {
      if (!v) continue
      const size = v.title.trim()
      if ((entry.variant_skus as Record<string,string | undefined>)[size] !== v.sku || seen.has(size)) throw new Error(`Trainer variant identity changed: ${v.id}`)
      seen.add(size)
      const eu = trainerEuSize(entry.family,size)
      const supplier = (entry.supplier_sizes as Record<string,{sku:string;cost_cny:number;remark:boolean;label:string} | undefined>)[eu]
      const outside = Number(eu)<entry.min_eu || Number(eu)>entry.max_eu
      if (outside || !supplier) {
        skipped.push({variant_id:v.id,code:entry.code,eu,item_id:entry.item_id,reason:outside?"outside_supplier_colour_size_range":"supplier_size_not_listed"})
        continue
      }
      rows.push({variant_id:v.id,platform:"WD",spu_code:entry.item_id,sku_code:supplier.sku,product_link:entry.product_link,
        supplier_attribute:`${entry.code} / ${entry.version} / EU ${eu}${supplier.remark ? ` / SIZE REMARK: EU ${eu}; supplier option: ${supplier.label}` : ""}`,
        cost_cny:supplier.cost_cny,active:true})
    }
    if (seen.size !== Object.keys(entry.variant_skus).length) throw new Error(`Trainer variant coverage changed: ${entry.code}`)
  }
  if (rows.length !== CODE_TRAINER_EXPECTED || skipped.length !== CODE_TRAINER_UNAVAILABLE || new Set(rows.map(r=>r.variant_id)).size !== rows.length) throw new Error("Trainer mapping coverage changed")
  return {rows,skipped}
}
export const sameCodeTrainerMap = (actual:object,expected:CodeTrainerMap) => Object.entries(expected).every(([k,v])=>k === "cost_cny" ? Number(actual[k]) === v : actual[k] === v)
export function auditCodeTrainerMappings(plan:ReturnType<typeof planCodeTrainerMappings>,stored:object[]) {
  const byVariant = new Map(stored.map(r=>[r['variant_id'],r]))
  const mismatch = plan.rows.filter(r=>!byVariant.has(r.variant_id)||!sameCodeTrainerMap(byVariant.get(r.variant_id)!,r))
  const invalidActive = plan.skipped.filter(r=>{ const saved=byVariant.get(r.variant_id); return saved?.['active'] && saved['spu_code'] === r.item_id })
  return {verified:!mismatch.length&&!invalidActive.length,products:CODE_TRAINER_PRODUCTS.length,expected:plan.rows.length,matching_active:plan.rows.length-mismatch.length,mismatched_variant_ids:mismatch.map(r=>r.variant_id),unavailable:plan.skipped,unsupported_active:invalidActive}
}
