import source from "./data/tnf-vest-supplier-mapping.json"
import { sameShoxMap, type ShoxMap } from "./shox-supplier-mapping"
export const TNF_VEST_SUPPLIER_PRODUCTS = source.products
export type TnfVestMap = ShoxMap
export type TnfVestUnavailable = { variant_id: string; colour: string; size: string }
export const TNF_VEST_SIZE: Record<string, string> = { XXS: "XS", XS: "S", S: "M", M: "L", L: "XL", XL: "XXL" }
export function planTnfVestMappings(products: { id: string; handle: string; external_id?: string | null; variants?: ({id:string;title:string;sku?:string|null}|null)[] | null }[]) {
  const rows: TnfVestMap[] = [], skipped: TnfVestUnavailable[] = []
  for (const entry of source.products) {
    const matches = products.filter(p => p.handle === entry.handle)
    if (matches.length !== 1 || matches[0].external_id !== entry.external_id) throw new Error(`Vest identity changed: ${entry.handle}`)
    const seen = new Set<string>()
    for (const v of matches[0].variants ?? []) {
      if (!v) continue
      if ((entry.variant_skus as Record<string,string>)[v.title] !== v.sku || seen.has(v.title)) throw new Error(`Vest variant changed: ${v.id}`)
      seen.add(v.title)
      const [colour, size] = v.title.split(" / ")
      const supplier = (source.colours as Record<string,{supplier_colour:string;supplier_skus:Record<string,string>}>)[colour]
      if (!supplier) continue // Unrequested colours stay untouched, including Purple and Light Blue.
      if (size === "XXL") { skipped.push({variant_id:v.id,colour,size}); continue }
      const supplierSize = TNF_VEST_SIZE[size]
      const sku = supplier.supplier_skus[supplierSize]
      if (!supplierSize || !sku) throw new Error(`Missing vest size: ${v.title}`)
      rows.push({variant_id:v.id,platform:"ALIBABA",spu_code:source.item_id,sku_code:sku,product_link:source.product_link,supplier_attribute:`${supplier.supplier_colour} / ${supplierSize} (MUSE ${size})`,cost_cny:170,active:true})
    }
    if (seen.size !== Object.keys(entry.variant_skus).length) throw new Error(`Vest coverage changed: ${entry.handle}`)
  }
  if (rows.length !== source.expected_mapped_variants || skipped.length !== source.expected_unavailable_variants || new Set(rows.map(r=>r.variant_id)).size !== rows.length) throw new Error("Vest mapping coverage changed")
  return { rows, skipped }
}
export const sameTnfVestMap = sameShoxMap
export function auditTnfVestMappings(plan: ReturnType<typeof planTnfVestMappings>, stored: object[]) {
  const byVariant = new Map(stored.map(r=>[r['variant_id'],r]))
  const mismatched = plan.rows.filter(r=>!byVariant.has(r.variant_id)||!sameTnfVestMap(byVariant.get(r.variant_id)!,r))
  const unsupportedActive = plan.skipped.filter(r=>byVariant.get(r.variant_id)?.['active'])
  return {verified:!mismatched.length&&!unsupportedActive.length,products:source.products.length,expected:plan.rows.length,matching_active:plan.rows.length-mismatched.length,mismatched_variant_ids:mismatched.map(r=>r.variant_id),unavailable:plan.skipped,unsupported_active:unsupportedActive}
}
