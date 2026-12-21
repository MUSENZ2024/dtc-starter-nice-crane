import source from "./data/additional-supplier-mapping.json"

export const ADDITIONAL_SUPPLIER_PRODUCTS = source.products
export const ADDITIONAL_EXPECTED_VARIANTS = source.expected_mapped_variants
export const ADDITIONAL_EXPECTED_UNAVAILABLE = source.expected_unavailable_variants

export type AdditionalProduct = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}
export type AdditionalMap = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string | null
  supplier_attribute: string | null
  cost_cny: number
  active: boolean
}
export type AdditionalUnavailable = { variant_id: string; code: string; eu: string; item_id: string }

export function planAdditionalMappings(products: AdditionalProduct[]) {
  const rows: AdditionalMap[] = []
  const skipped: AdditionalUnavailable[] = []
  for (const entry of ADDITIONAL_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Additional product: ${entry.handle}`)
    const product = matches[0]
    if (product.id !== entry.product_id || product.external_id !== entry.external_id) throw new Error(`Additional product code mismatch: ${entry.handle}`)
    const seen = new Set<string>()
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const title = variant.title.trim()
      const eu = additionalEuSize(entry.family, title)
      if (!/^\d+(?:\.5)?$/.test(eu) || seen.has(title)) throw new Error(`Unrecognized or duplicate Additional EU size: ${variant.title}`)
      if ((entry.variant_skus as Record<string, string | undefined>)[title] !== variant.sku || (entry.variant_ids as Record<string, string | undefined>)[title] !== variant.id) throw new Error(`Additional variant SKU mismatch: ${variant.id}`)
      seen.add(title)
      const supplierEu = (entry.size_overrides as Record<string, string | undefined>)[eu] ?? eu
      const supplier = (entry.supplier_sizes as Record<string, { sku: string; cost_cny: number; remark: boolean; label: string; version: string } | undefined>)[supplierEu]
      if (!supplier) {
        skipped.push({ variant_id: variant.id, code: entry.code, eu, item_id: entry.item_id })
        continue
      }
      rows.push({
        variant_id: variant.id, platform: entry.platform, spu_code: entry.item_id, sku_code: supplier.sku,
        product_link: entry.product_link,
        supplier_attribute: `${entry.supplier_colour}${supplier.version ? ` / ${supplier.version}` : ""} / EU ${supplierEu}${supplierEu !== eu ? ` (MUSE EU ${eu})` : ""}${supplier.remark ? ` / SIZE REMARK: ${entry.code} ship EU ${supplierEu}; supplier option: ${supplier.label}` : ""}`,
        cost_cny: supplier.cost_cny, active: true,
      })
    }
    if (seen.size !== Object.keys(entry.variant_skus).length) throw new Error(`Additional variant coverage changed: ${entry.code}`)
  }
  if (rows.length !== ADDITIONAL_EXPECTED_VARIANTS || skipped.length !== ADDITIONAL_EXPECTED_UNAVAILABLE ||
      new Set(rows.map((r) => r.variant_id)).size !== rows.length) throw new Error("Additional supplier coverage changed")
  return { rows, skipped }
}

export const sameAdditionalMap = (actual: object, expected: AdditionalMap) => Object.entries(expected).every(([key, value]) =>
  key === "cost_cny" ? Number(actual[key]) === value : actual[key] === value
)

export function auditAdditionalMappings(plan: ReturnType<typeof planAdditionalMappings>, stored: object[]) {
  const byVariant = new Map(stored.map((r) => [r["variant_id"], r]))
  const mismatched = plan.rows.filter((r) => !byVariant.has(r.variant_id) || !sameAdditionalMap(byVariant.get(r.variant_id)!, r))
  const unsupportedActive = plan.skipped.filter((r) => byVariant.get(r.variant_id)?.["active"] && byVariant.get(r.variant_id)?.["spu_code"] === r.item_id)
  return {
    verified: mismatched.length === 0 && unsupportedActive.length === 0,
    products: ADDITIONAL_SUPPLIER_PRODUCTS.length, expected: plan.rows.length,
    matching_active: plan.rows.length - mismatched.length,
    mismatched_variant_ids: mismatched.map((r) => r.variant_id),
    unavailable: plan.skipped, unsupported_active: unsupportedActive,
  }
}

// Same conversion as the MUSE adidas size guide. Numeric titles already are EU.
export const ADDITIONAL_ADIDAS_US_TO_EU: Record<string, string> = {
  "3.5":"35.5", "4":"36", "4.5":"36.5", "5":"37", "5.5":"38",
  "6":"38.5", "6.5":"39", "7":"40", "7.5":"40.5", "8":"41",
  "8.5":"42", "9":"42.5", "9.5":"43", "10":"44", "11":"45",
}
export function additionalEuSize(family: string, title: string): string {
  if (/^\d+(?:\.5)?$/.test(title)) return title
  const match = /^M (\d+(?:\.5)?) \/ W (\d+(?:\.5)?)$/.exec(title)
  const eu = match && family === "samba" && Number(match[2]) === Number(match[1]) + 1.5 ? ADDITIONAL_ADIDAS_US_TO_EU[match[1]] : undefined
  if (!eu) throw new Error(`Unrecognized Additional size: ${title}`)
  return eu
}
