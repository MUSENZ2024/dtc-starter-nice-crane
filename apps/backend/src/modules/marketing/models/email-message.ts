import { model } from "@medusajs/framework/utils"
const EmailMessage = model.define("email_message", {
  id: model.id().primaryKey(), email: model.text(), subject: model.text(), category: model.text(),
  recovery_id: model.text().nullable(), source_event_id: model.text().nullable(), campaign_id: model.text().nullable(), email_event_id: model.text().nullable(),
  tracking_token: model.text(), provider_id: model.text().nullable(),
  status: model.enum(["sending", "sent", "failed", "delivered", "bounced", "complained"]).default("sending"),
  sent_at: model.dateTime().nullable(), delivered_at: model.dateTime().nullable(),
  bounced_at: model.dateTime().nullable(), complained_at: model.dateTime().nullable(),
  error: model.text().nullable(), is_test: model.boolean().default(false),
}).indexes([{ on: ["tracking_token"], unique: true }, { on: ["campaign_id", "sent_at"] }, { on: ["provider_id"] }, { on: ["email_event_id"] }])
export default EmailMessage
