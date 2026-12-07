import source from "./data/shox-supplier-mapping.json"

export const SHOX_SUPPLIER_PRODUCTS = source.products
export const SHOX_EXPECTED_VARIANTS = source.expected_mapped_variants
export const SHOX_EXPECTED_UNAVAILABLE = source.expected_unavailable_variants

// Merchant-supplied MUSE screenshots: convert the displayed US men's size.
// Legacy SKU suffix 37 is rounded; the ordering size for M5 is EU37.5.
export const SHOX_US_TO_EU: Record<string, string> = {
  "4": "36", "5": "37.5", "5.5": "38", "6.5": "39", "7": "40",
  "8": "41", "8.5": "42", "9.5": "43", "10": "44", "11": "45",
}

export type ShoxProduct = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}
export type ShoxMap = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string | null
  supplier_attribute: string | null
  cost_cny: number
  active: boolean
}
export type ShoxUnavailable = { variant_id: string; code: string; mens_size: string; eu: string }

export function planShoxMappings(products: ShoxProduct[]) {
  const rows: ShoxMap[] = []
  const skipped: ShoxUnavailable[] = []
  for (const entry of SHOX_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Shox product: ${entry.handle}`)
    const product = matches[0]
    if (product.external_id !== entry.external_id) throw new Error(`Shox product code mismatch: ${entry.handle}`)
    const seen = new Set<string>()
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const match = /^M (\d+(?:\.5)?) \/ W (\d+(?:\.5)?)$/.exec(variant.title.trim())
      const mens = match?.[1]
      const eu = mens && SHOX_US_TO_EU[mens]
      if (!mens || !eu || Number(match![2]) !== Number(mens) + 1.5 || seen.has(mens)) {
        throw new Error(`Unrecognized or duplicate Shox US size: ${variant.title}`)
      }
      if ((entry.variant_skus as Record<string, string | undefined>)[mens] !== variant.sku) {
        throw new Error(`Shox variant SKU mismatch: ${variant.id}`)
      }
      seen.add(mens)
      const sku = (entry.supplier_skus as Record<string, string | undefined>)[eu]
      if (!sku) {
        skipped.push({ variant_id: variant.id, code: entry.code, mens_size: mens, eu })
        continue
      }
      rows.push({
        variant_id: variant.id, platform: "WD", spu_code: source.item_id, sku_code: sku,
        product_link: source.product_link,
        supplier_attribute: `${entry.supplier_colour} / ${source.version} / EU ${eu} (US M ${mens} / W ${match![2]})`,
        cost_cny: entry.cost_cny, active: true,
      })
    }
    if (seen.size !== Object.keys(entry.variant_skus).length) throw new Error(`Shox variant coverage changed: ${entry.code}`)
  }
  if (rows.length !== SHOX_EXPECTED_VARIANTS || skipped.length !== SHOX_EXPECTED_UNAVAILABLE ||
      new Set(rows.map((r) => r.variant_id)).size !== rows.length) throw new Error("Shox supplier coverage changed")
  return { rows, skipped }
}

export const sameShoxMap = (actual: object, expected: ShoxMap) => Object.entries(expected).every(([key, value]) =>
  key === "cost_cny" ? Number(actual[key]) === value : actual[key] === value
)

export function auditShoxMappings(plan: ReturnType<typeof planShoxMappings>, stored: object[]) {
  const byVariant = new Map(stored.map((r) => [r["variant_id"], r]))
  const mismatched = plan.rows.filter((r) => !byVariant.has(r.variant_id) || !sameShoxMap(byVariant.get(r.variant_id)!, r))
  const unsupportedActive = plan.skipped.filter((r) => byVariant.get(r.variant_id)?.["active"])
  return {
    verified: mismatched.length === 0 && unsupportedActive.length === 0,
    products: SHOX_SUPPLIER_PRODUCTS.length, expected: plan.rows.length,
    matching_active: plan.rows.length - mismatched.length,
    mismatched_variant_ids: mismatched.map((r) => r.variant_id),
    unavailable: plan.skipped, unsupported_active: unsupportedActive,
  }
}
