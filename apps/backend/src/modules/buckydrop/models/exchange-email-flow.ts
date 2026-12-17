import { model } from "@medusajs/framework/utils"
export default model.define("buckydrop_exchange_email_flow", {
  id: model.id({ prefix: "bdef" }).primaryKey(),
  exchange_id: model.text().unique(), order_id: model.text(),
  confirmed_at: model.dateTime(), preparing_due_at: model.dateTime(),
  status: model.text().default("active"),
})
