import { model } from "@medusajs/framework/utils"

// Original purchase plus independently keyed exchange purchases; shared webhook/tracking state.
const BuckyDropShopOrder = model.define("buckydrop_shop_order", {
  id: model.id({ prefix: "bdso" }).primaryKey(),
  order_id: model.text(),
  exchange_id: model.text().unique().nullable(),
  submission_payload: model.json().nullable(),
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
}).indexes([
  { name: "IDX_buckydrop_shop_order_original_unique", on: ["order_id"], unique: true,
    where: "exchange_id IS NULL AND deleted_at IS NULL" },
])

export default BuckyDropShopOrder
