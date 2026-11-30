import { model } from "@medusajs/framework/utils"

// One row per MUSE variant -> the exact supplier SKU BuckyDrop should buy.
// e.g. Nuptse Black / "M" (US) -> supplier "Black / L" (Asia).
const BuckyDropVariantMap = model.define("buckydrop_variant_map", {
  id: model.id({ prefix: "bdvm" }).primaryKey(),
  variant_id: model.text().unique(),
  platform: model.text(), // BuckyDrop platform code returned by product detail (1688 / Taobao / ...)
  spu_code: model.text(),
  sku_code: model.text(),
  product_link: model.text().nullable(),
  supplier_attribute: model.text().nullable(), // e.g. "Black / L"
  cost_cny: model.bigNumber(), // supplier unit cost in CNY yuan
  active: model.boolean().default(true),
})

export default BuckyDropVariantMap
