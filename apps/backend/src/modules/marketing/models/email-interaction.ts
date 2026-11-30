import { model } from "@medusajs/framework/utils"
const EmailInteraction = model.define("email_interaction", {
  id: model.id().primaryKey(), message_id: model.text(), campaign_id: model.text().nullable(),
  kind: model.enum(["open", "click", "delivered", "bounced", "complained", "unsubscribed"]),
  destination: model.text().nullable(), occurred_at: model.dateTime(),
  device: model.text().nullable(), country: model.text().nullable(),
  source: model.text().default("tracking"), deduplication_key: model.text(),
}).indexes([{ on: ["message_id", "occurred_at"] }, { on: ["campaign_id", "kind", "occurred_at"] }, { on: ["deduplication_key"], unique: true }])
export default EmailInteraction
