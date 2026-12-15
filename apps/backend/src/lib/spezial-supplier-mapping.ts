import source from "./data/spezial-supplier-mapping.json"

export const SPEZIAL_SUPPLIER_PRODUCTS = source.products
export const SPEZIAL_EXPECTED_VARIANTS = source.expected_mapped_variants
export const SPEZIAL_EXPECTED_UNAVAILABLE = source.expected_unavailable_variants

// Merchant-supplied size chart; use display titles, not legacy SKU suffixes.
export const SPEZIAL_US_TO_EU: Record<string,string> = {
 "3.5":"35.5","4":"36","4.5":"36.5","5":"37","5.5":"38","6":"38.5","6.5":"39",
 "7":"40","7.5":"40.5","8":"41","8.5":"42","9":"42.5","9.5":"43","10":"44","11":"45",
}
export type SpezialProduct = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}
export type SpezialMap = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string | null
  supplier_attribute: string | null
  cost_cny: number
  active: boolean
}
export type SpezialUnavailable = { variant_id: string; code: string; eu: string }

export function planSpezialMappings(products: SpezialProduct[]) {
  const rows: SpezialMap[] = []
  const skipped: SpezialUnavailable[] = []
  for (const entry of SPEZIAL_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Spezial product: ${entry.handle}`)
    const product = matches[0]
    if (product.external_id !== entry.external_id) throw new Error(`Spezial product code mismatch: ${entry.handle}`)
    const seen = new Set<string>()
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const title = variant.title.trim()
      const match = /^M (\d+(?:\.5)?) \/ W (\d+(?:\.5)?)$/.exec(title)
      const eu = match && SPEZIAL_US_TO_EU[match[1]]
      if (!match || !eu || Number(match[2]) !== Number(match[1])+1.5 || seen.has(title)) throw new Error(`Unrecognized or duplicate Spezial US size: ${variant.title}`)
      if ((entry.variant_skus as Record<string, string | undefined>)[title] !== variant.sku) throw new Error(`Spezial variant SKU mismatch: ${variant.id}`)
      seen.add(title)
      const sku = (entry.supplier_skus as Record<string, string | undefined>)[eu]
      if (!sku) {
        skipped.push({ variant_id: variant.id, code: entry.code, eu })
        continue
      }
      rows.push({
        variant_id: variant.id, platform: "WD", spu_code: source.item_id, sku_code: sku,
        product_link: source.product_link,
        supplier_attribute: `${entry.supplier_colour} / EU ${eu} (${title})`,
        cost_cny: entry.cost_cny, active: true,
      })
    }
    if (seen.size !== Object.keys(entry.variant_skus).length) throw new Error(`Spezial variant coverage changed: ${entry.code}`)
  }
  if (rows.length !== SPEZIAL_EXPECTED_VARIANTS || skipped.length !== SPEZIAL_EXPECTED_UNAVAILABLE ||
      new Set(rows.map((r) => r.variant_id)).size !== rows.length) throw new Error("Spezial supplier coverage changed")
  return { rows, skipped }
}

export const sameSpezialMap = (actual: object, expected: SpezialMap) => Object.entries(expected).every(([key, value]) =>
  key === "cost_cny" ? Number(actual[key]) === value : actual[key] === value
)

export function auditSpezialMappings(plan: ReturnType<typeof planSpezialMappings>, stored: object[]) {
  const byVariant = new Map(stored.map((r) => [r["variant_id"], r]))
  const mismatched = plan.rows.filter((r) => !byVariant.has(r.variant_id) || !sameSpezialMap(byVariant.get(r.variant_id)!, r))
  const unsupportedActive = plan.skipped.filter((r) => byVariant.get(r.variant_id)?.["active"])
  return {
    verified: mismatched.length === 0 && unsupportedActive.length === 0,
    products: SPEZIAL_SUPPLIER_PRODUCTS.length, expected: plan.rows.length,
    matching_active: plan.rows.length - mismatched.length,
    mismatched_variant_ids: mismatched.map((r) => r.variant_id),
    unavailable: plan.skipped, unsupported_active: unsupportedActive,
  }
}
