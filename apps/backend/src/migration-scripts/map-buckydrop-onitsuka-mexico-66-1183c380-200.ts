import type { ExecArgs } from "@medusajs/framework/types"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

// Maps Onitsuka Tiger Mexico 66 colour 1183C380-200 to Weidian item
// 7875825823 ("[EG Batch] Mexico 66", platform WD, CNY 105). This is a
// different listing from map-buckydrop-onitsuka-mexico-66-colours.ts
// (item 7875757211) - it offers most of the same style codes we already
// mapped there (checked via BuckyDrop Product Detail Query), but 1183C380-200
// is the one style code on this listing with a matching live product handle
// ("asics-onitsuka-tiger-mexico-66-1183c380-200") that wasn't covered yet.
// Same bundling pattern as the other listing: the product has no discrete
// 36.5/37.5/38.5/39 variants - those plus 36/37/38 are fulfilled by a single
// bundled SKU, with the exact size recorded in supplier_attribute as a remark.
const SPU_CODE = "7875825823"
const PLATFORM = "WD"
const PRODUCT_LINK = "https://shop1813934671.v.weidian.com/item.html?itemID=7875825823"
const COST_CNY = 105
const HANDLE = "asics-onitsuka-tiger-mexico-66-1183c380-200"
const CODE = "1183C380-200"
const BUNDLE_SKU = "132132972554"
const BUNDLED_SIZES = new Set(["36", "36.5", "37", "38", "38.5", "39"])
const SIZES: Record<string, string> = {
  "40": "132132972576",
  "40.5": "132132972578",
  "41.5": "132132972580",
  "42": "132132972582",
  "42.5": "132132972584",
  "43.5": "132132972586",
  "44": "132132972588",
  "44.5": "132132972590",
  "45": "132132972592",
}

export default async function ({ container }: ExecArgs) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve(ContainerRegistrationKeys.QUERY)

  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "variants.id", "variants.title"],
    filters: { handle: HANDLE },
  })
  const product = data[0]
  if (!product) {
    console.log(`buckydrop-onitsuka-mexico-66-1183c380-200 product ${HANDLE} not found; nothing mapped`)
    return
  }

  let count = 0
  let skipped = 0
  for (const variant of product.variants ?? []) {
    if (!variant) continue
    const size = String(variant.title).trim()
    const sku = BUNDLED_SIZES.has(size) ? BUNDLE_SKU : SIZES[size]
    if (!sku) {
      skipped++
      continue
    }
    const row = {
      variant_id: variant.id,
      platform: PLATFORM,
      spu_code: SPU_CODE,
      sku_code: sku,
      product_link: PRODUCT_LINK,
      supplier_attribute: BUNDLED_SIZES.has(size)
        ? `${CODE} / 36-37-37.5-38-39-39.5 batch - REMARK: ship size ${size}`
        : `${CODE} / ${size}`,
      cost_cny: COST_CNY,
      active: true,
    }
    const [existing] = await svc.listBuckyDropVariantMaps({ variant_id: variant.id })
    if (existing) await svc.updateBuckyDropVariantMaps({ id: existing.id, ...row })
    else await svc.createBuckyDropVariantMaps(row)
    count++
  }
  console.log(`buckydrop-onitsuka-mexico-66-1183c380-200 mapped ${count} variants (${skipped} skipped, e.g. 41)`)
}
