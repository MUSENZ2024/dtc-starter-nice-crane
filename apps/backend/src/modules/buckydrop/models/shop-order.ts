import { model } from "@medusajs/framework/utils"

// One BuckyDrop shop order per MUSE order: idempotency + webhook state.
const BuckyDropShopOrder = model.define("buckydrop_shop_order", {
  id: model.id({ prefix: "bdso" }).primaryKey(),
  order_id: model.text().unique(),
  partner_order_no: model.text().unique(),
  shop_order_no: model.text().nullable(),
  platform_order_codes: model.json().nullable(),
  status: model.text().default("submitted"), // submitted | created | failed | shipped | cancelled
  platform_order_status: model.number().nullable(),
  fulfillment_status: model.number().nullable(),
  package_codes: model.json().nullable(),
  tracking: model.json().nullable(),
  last_event: model.text().nullable(),
  fail_reason: model.text().nullable(),
})

export default BuckyDropShopOrder
