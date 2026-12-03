import source from "./data/salomon-supplier-mapping.json"

export const SALOMON_SUPPLIER_PRODUCTS = source.products

// MUSE uses US men's sizes. EU conversions follow the supplied MUSE chart;
// supplier labels and the OT 37.5 exception were confirmed by the merchant.
const SIZES: Record<string, { eu: string; supplier: string }> = {
  "4": { eu: "36", supplier: "36" },
  "4.5": { eu: "36 2/3", supplier: "36.5" },
  "5": { eu: "37 1/3", supplier: "37" },
  "5.5": { eu: "38", supplier: "38" },
  "6": { eu: "38 2/3", supplier: "38.5" },
  "6.5": { eu: "39 1/3", supplier: "39" },
  "7": { eu: "40", supplier: "40" },
  "7.5": { eu: "40 2/3", supplier: "40.5" },
  "8": { eu: "41 1/3", supplier: "41" },
  "8.5": { eu: "42", supplier: "42" },
  "9": { eu: "42 2/3", supplier: "42.5" },
  "9.5": { eu: "43 1/3", supplier: "43" },
  "10": { eu: "44", supplier: "44" },
  "10.5": { eu: "44 2/3", supplier: "44.5" },
  "11": { eu: "45 1/3", supplier: "45" },
  "11.5": { eu: "46", supplier: "46" },
}

export type SalomonProduct = {
  id: string
  handle: string
  external_id?: string | null
  variants?: ({ id: string; title: string; sku?: string | null } | null)[] | null
}

export type SalomonMap = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link: string
  supplier_attribute: string
  cost_cny: number
  active: boolean
}

export function planSalomonMappings(products: SalomonProduct[]) {
  const rows: SalomonMap[] = []
  const skipped: { variant_id: string; code: string; mens_size: string }[] = []
  for (const entry of SALOMON_SUPPLIER_PRODUCTS) {
    const matches = products.filter((p) => p.handle === entry.handle)
    if (matches.length !== 1) throw new Error(`Expected one Salomon product: ${entry.handle}`)
    const product = matches[0]
    if (product.external_id !== `yupoo-salomon-xt6-${entry.code}`) {
      throw new Error(`Salomon product code mismatch: ${entry.handle}`)
    }
    if (!product.variants?.length) throw new Error(`No variants: ${entry.handle}`)
    const seenSizes = new Set<string>()
    for (const variant of product.variants) {
      if (!variant) continue
      const match = /^M (\d+(?:\.5)?) \/ W (\d+(?:\.5)?)$/.exec(variant.title.trim())
      const size = match && SIZES[match[1]]
      // Some existing products display W = M + 1.5. The supplier conversion
      // follows the US men's value, cross-checked against the variant SKU.
      if (!match || !size || ![1, 1.5].includes(Number(match[2]) - Number(match[1]))) {
        throw new Error(`Unrecognized Salomon size: ${entry.code} / ${variant.title}`)
      }
      if (variant.sku !== `SALOMON-XT6-${entry.code}-${match[1]}` || seenSizes.has(match[1])) {
        throw new Error(`Salomon variant SKU mismatch or duplicate: ${variant.id}`)
      }
      seenSizes.add(match[1])
      const supplierSize = entry.version === "OT" && match[1] === "5" ? "37.5" : size.supplier
      const bundled = entry.version === "M" && Number(supplierSize) <= 39
      const sku = (entry.supplier_skus as Record<string, string | undefined>)[bundled ? "36-39" : supplierSize]
      if (!sku) {
        skipped.push({ variant_id: variant.id, code: entry.code, mens_size: match[1] })
        continue
      }
      rows.push({
        variant_id: variant.id,
        platform: "WD",
        spu_code: entry.item_id,
        sku_code: sku,
        product_link: `https://shop1827186615.v.weidian.com/item.html?itemID=${entry.item_id}`,
        supplier_attribute: `${entry.code} / ${entry.version} version / supplier size ${supplierSize} (EU ${size.eu})${bundled ? ` - REMARK: ${entry.code} ship size ${supplierSize} (EU ${size.eu})` : ""}`,
        cost_cny: entry.cost_cny,
        active: true,
      })
    }
    if (seenSizes.size !== 16) throw new Error(`Expected 16 Salomon variants: ${entry.code}`)
  }
  if (new Set(rows.map((r) => r.variant_id)).size !== rows.length) throw new Error("Duplicate Salomon variants")
  return { rows, skipped }
}
