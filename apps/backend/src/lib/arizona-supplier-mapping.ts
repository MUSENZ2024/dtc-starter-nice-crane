import source from "./data/arizona-supplier-mapping.json"

export const ARIZONA_SUPPLIER_PRODUCTS = source.products
export const ARIZONA_EXPECTED_VARIANTS = 57

export type ArizonaProduct = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}

export type ArizonaMap = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string | null
  supplier_attribute: string | null
  cost_cny: number
  active: boolean
}

export function planArizonaMappings(products: ArizonaProduct[]): ArizonaMap[] {
  const rows: ArizonaMap[] = []
  for (const entry of ARIZONA_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Arizona product: ${entry.handle}`)
    const product = matches[0]
    if (product.external_id !== entry.external_id) throw new Error(`Arizona product identity changed: ${entry.handle}`)
    const seenSizes = new Set<string>()
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const size = variant.title.trim()
      const sku = (entry.skus as Record<string, string | undefined>)[size]
      if (!entry.muse_sizes.includes(size) || !sku || seenSizes.has(size)) {
        throw new Error(`Unsupported or duplicate Arizona EU size: ${entry.handle} / ${variant.title}`)
      }
      if (variant.sku !== `${entry.muse_sku_prefix}${size}`) throw new Error(`Arizona variant SKU mismatch: ${variant.id}`)
      seenSizes.add(size)
      rows.push({
        variant_id: variant.id,
        platform: "WD",
        spu_code: entry.item_id,
        sku_code: sku,
        product_link: entry.product_link,
        supplier_attribute: `${entry.colour}${entry.version ? ` / ${entry.version} version` : ""} / EU ${size}`,
        cost_cny: entry.cost_cny,
        active: true,
      })
    }
    if (seenSizes.size !== entry.muse_sizes.length) throw new Error(`Arizona variant coverage changed: ${entry.handle}`)
  }
  if (rows.length !== ARIZONA_EXPECTED_VARIANTS || new Set(rows.map((r) => r.variant_id)).size !== rows.length) {
    throw new Error("Arizona mapping coverage changed")
  }
  return rows
}

export const sameArizonaMap = (actual: object, expected: ArizonaMap) =>
  Object.entries(expected).every(([key, value]) =>
    key === "cost_cny" ? Number(actual[key]) === value : actual[key] === value
  )

export function auditArizonaMappings(rows: ArizonaMap[], stored: object[]) {
  const byVariant = new Map(stored.map((r) => [r["variant_id"], r]))
  const mismatched = rows.filter((r) => !byVariant.has(r.variant_id) || !sameArizonaMap(byVariant.get(r.variant_id)!, r))
  return {
    verified: rows.length === ARIZONA_EXPECTED_VARIANTS && mismatched.length === 0,
    products: ARIZONA_SUPPLIER_PRODUCTS.length,
    expected: rows.length,
    matching_active: rows.length - mismatched.length,
    mismatched_variant_ids: mismatched.map((r) => r.variant_id),
  }
}
