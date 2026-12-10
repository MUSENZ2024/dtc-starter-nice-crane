import source from "./data/birkenstock-supplier-mapping.json"

export const BIRKENSTOCK_SUPPLIER_PRODUCTS = source.products
export const BIRKENSTOCK_EXPECTED_VARIANTS = source.products.reduce((total, p) => total + p.muse_sizes.length, 0)

export type BirkenstockProduct = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}

export type BirkenstockMap = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string | null
  supplier_attribute: string | null
  cost_cny: number
  active: boolean
}

export function planBirkenstockMappings(products: BirkenstockProduct[]): BirkenstockMap[] {
  const rows: BirkenstockMap[] = []
  for (const entry of BIRKENSTOCK_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Birkenstock product: ${entry.handle}`)
    const product = matches[0]
    if (product.external_id !== entry.external_id) throw new Error(`Birkenstock product identity changed: ${entry.handle}`)
    const seenSizes = new Set<string>()
    for (const variant of product.variants ?? []) {
      if (!variant) continue
      const size = variant.title.trim()
      const sku = (entry.skus as Record<string, string | undefined>)[size]
      if (!entry.muse_sizes.includes(size) || !sku || seenSizes.has(size)) {
        throw new Error(`Unsupported or duplicate Birkenstock EU size: ${entry.handle} / ${variant.title}`)
      }
      if (variant.sku !== `${entry.muse_sku_prefix}${size}`) throw new Error(`Birkenstock variant SKU mismatch: ${variant.id}`)
      seenSizes.add(size)
      rows.push({
        variant_id: variant.id,
        platform: entry.platform,
        spu_code: entry.item_id,
        sku_code: sku,
        product_link: entry.product_link,
        supplier_attribute: `${entry.colour}${entry.version ? ` / ${entry.version} version` : ""} / EU ${size}`,
        cost_cny: entry.cost_cny,
        active: true,
      })
    }
    if (seenSizes.size !== entry.muse_sizes.length) throw new Error(`Birkenstock variant coverage changed: ${entry.handle}`)
  }
  if (rows.length !== BIRKENSTOCK_EXPECTED_VARIANTS || new Set(rows.map((r) => r.variant_id)).size !== rows.length) {
    throw new Error("Birkenstock mapping coverage changed")
  }
  return rows
}

export const sameBirkenstockMap = (actual: object, expected: BirkenstockMap) =>
  Object.entries(expected).every(([key, value]) =>
    key === "cost_cny" ? Number(actual[key]) === value : actual[key] === value
  )

export function auditBirkenstockMappings(rows: BirkenstockMap[], stored: object[]) {
  const byVariant = new Map(stored.map((r) => [r["variant_id"], r]))
  const mismatched = rows.filter((r) => !byVariant.has(r.variant_id) || !sameBirkenstockMap(byVariant.get(r.variant_id)!, r))
  return {
    verified: rows.length === BIRKENSTOCK_EXPECTED_VARIANTS && mismatched.length === 0,
    products: BIRKENSTOCK_SUPPLIER_PRODUCTS.length,
    expected: rows.length,
    matching_active: rows.length - mismatched.length,
    mismatched_variant_ids: mismatched.map((r) => r.variant_id),
  }
}
