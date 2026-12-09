import source from "./data/adrian-supplier-mapping.json"

export const ADRIAN_SUPPLIER_PRODUCTS = source.products
export const ADRIAN_EXPECTED_VARIANTS = source.expected_mapped_variants
export const ADRIAN_EXPECTED_UNAVAILABLE = source.expected_unavailable_variants

export type AdrianProduct = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}
export type AdrianMap = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string | null
  supplier_attribute: string | null
  cost_cny: number
  active: boolean
}
export type AdrianUnavailable = { variant_id: string; code: string; eu: string }

export function planAdrianMappings(products: AdrianProduct[]) {
  const rows: AdrianMap[] = []
  const skipped: AdrianUnavailable[] = []
  for (const entry of ADRIAN_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Adrian product: ${entry.handle}`)
    const product = matches[0]
    if (product.external_id !== entry.external_id) throw new Error(`Adrian product code mismatch: ${entry.handle}`)
    const seen = new Set<string>()
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const eu = variant.title.trim()
      if (!/^\d+$/.test(eu) || seen.has(eu)) throw new Error(`Unrecognized or duplicate Adrian EU size: ${variant.title}`)
      if ((entry.variant_skus as Record<string, string | undefined>)[eu] !== variant.sku) throw new Error(`Adrian variant SKU mismatch: ${variant.id}`)
      seen.add(eu)
      const sku = (entry.supplier_skus as Record<string, string | undefined>)[eu]
      if (!sku) {
        skipped.push({ variant_id: variant.id, code: entry.code, eu })
        continue
      }
      rows.push({
        variant_id: variant.id, platform: "WD", spu_code: source.item_id, sku_code: sku,
        product_link: source.product_link,
        supplier_attribute: `${entry.supplier_colour} / EU ${eu}`,
        cost_cny: entry.cost_cny, active: true,
      })
    }
    if (seen.size !== Object.keys(entry.variant_skus).length) throw new Error(`Adrian variant coverage changed: ${entry.code}`)
  }
  if (rows.length !== ADRIAN_EXPECTED_VARIANTS || skipped.length !== ADRIAN_EXPECTED_UNAVAILABLE ||
      new Set(rows.map((r) => r.variant_id)).size !== rows.length) throw new Error("Adrian supplier coverage changed")
  return { rows, skipped }
}

export const sameAdrianMap = (actual: object, expected: AdrianMap) => Object.entries(expected).every(([key, value]) =>
  key === "cost_cny" ? Number(actual[key]) === value : actual[key] === value
)

export function auditAdrianMappings(plan: ReturnType<typeof planAdrianMappings>, stored: object[]) {
  const byVariant = new Map(stored.map((r) => [r["variant_id"], r]))
  const mismatched = plan.rows.filter((r) => !byVariant.has(r.variant_id) || !sameAdrianMap(byVariant.get(r.variant_id)!, r))
  const unsupportedActive = plan.skipped.filter((r) => byVariant.get(r.variant_id)?.["active"])
  return {
    verified: mismatched.length === 0 && unsupportedActive.length === 0,
    products: ADRIAN_SUPPLIER_PRODUCTS.length, expected: plan.rows.length,
    matching_active: plan.rows.length - mismatched.length,
    mismatched_variant_ids: mismatched.map((r) => r.variant_id),
    unavailable: plan.skipped, unsupported_active: unsupportedActive,
  }
}
