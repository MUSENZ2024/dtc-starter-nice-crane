import source from "./data/nb9060-supplier-mapping.json"

export const NB9060_SUPPLIER_PRODUCTS = source.products
export const NB9060_EXPECTED_VARIANTS = source.expected_mapped_variants
export const NB9060_EXPECTED_UNAVAILABLE = source.expected_unavailable_variants

export type Nb9060Product = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}
export type Nb9060Map = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string | null
  supplier_attribute: string | null
  cost_cny: number
  active: boolean
}
export type Nb9060Unavailable = { variant_id: string; code: string; eu: string; item_id: string }

export function planNb9060Mappings(products: Nb9060Product[]) {
  const rows: Nb9060Map[] = []
  const skipped: Nb9060Unavailable[] = []
  for (const entry of NB9060_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Nb9060 product: ${entry.handle}`)
    const product = matches[0]
    if (product.id !== entry.product_id || product.external_id !== entry.external_id) throw new Error(`Nb9060 product code mismatch: ${entry.handle}`)
    const seen = new Set<string>()
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const title = variant.title.trim()
      const eu = nb9060EuSize(entry.family, title)
      if (!/^\d+(?:\.5)?$/.test(eu) || seen.has(title)) throw new Error(`Unrecognized or duplicate Nb9060 EU size: ${variant.title}`)
      if ((entry.variant_skus as Record<string, string | undefined>)[title] !== variant.sku || (entry.variant_ids as Record<string, string | undefined>)[title] !== variant.id) throw new Error(`Nb9060 variant SKU mismatch: ${variant.id}`)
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
    if (seen.size !== Object.keys(entry.variant_skus).length) throw new Error(`Nb9060 variant coverage changed: ${entry.code}`)
  }
  if (rows.length !== NB9060_EXPECTED_VARIANTS || skipped.length !== NB9060_EXPECTED_UNAVAILABLE ||
      new Set(rows.map((r) => r.variant_id)).size !== rows.length) throw new Error("Nb9060 supplier coverage changed")
  return { rows, skipped }
}

export const sameNb9060Map = (actual: object, expected: Nb9060Map) => Object.entries(expected).every(([key, value]) =>
  key === "cost_cny" ? Number(actual[key]) === value : actual[key] === value
)

export function auditNb9060Mappings(plan: ReturnType<typeof planNb9060Mappings>, stored: object[]) {
  const byVariant = new Map(stored.map((r) => [r["variant_id"], r]))
  const mismatched = plan.rows.filter((r) => !byVariant.has(r.variant_id) || !sameNb9060Map(byVariant.get(r.variant_id)!, r))
  const unsupportedActive = plan.skipped.filter((r) => byVariant.get(r.variant_id)?.["active"] && byVariant.get(r.variant_id)?.["spu_code"] === r.item_id)
  return {
    verified: mismatched.length === 0 && unsupportedActive.length === 0,
    products: NB9060_SUPPLIER_PRODUCTS.length, expected: plan.rows.length,
    matching_active: plan.rows.length - mismatched.length,
    mismatched_variant_ids: mismatched.map((r) => r.variant_id),
    unavailable: plan.skipped, unsupported_active: unsupportedActive,
  }
}

// MUSE 9060 variant titles already use EU sizes. No size substitutions approved.
export function nb9060EuSize(_family: string, title: string): string {
 if(!/^\d+(?:\.5)?$/.test(title))throw new Error(`Unrecognized NB9060 EU size: ${title}`)
 return title
}
