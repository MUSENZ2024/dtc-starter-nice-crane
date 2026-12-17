import { model } from "@medusajs/framework/utils"
export default model.define("buckydrop_exchange_email_delivery", {
  id: model.id({ prefix: "bded" }).primaryKey(),
  dedupe_key: model.text().unique(), exchange_id: model.text(), order_id: model.text(),
  stage: model.text(), package_code: model.text().nullable(),
  status: model.text().default("sending"), sent_at: model.dateTime().nullable(), error: model.text().nullable(),
})
