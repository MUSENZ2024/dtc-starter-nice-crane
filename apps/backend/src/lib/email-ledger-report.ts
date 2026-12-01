import { emailReportingMetrics } from "./email-reporting-metrics"
export function buildEmailLedgerReport(messages: Record<string, any>[], interactions: Record<string, any>[]) {
 const production = messages.filter(m => !m.is_test)
 const ids = new Set(production.map(m => m.id))
 const activity = interactions.filter(i => ids.has(i.message_id))
 const summary = (rows: Record<string, any>[]) => {
  const own = new Set(rows.map(m => m.id))
  return { sent: rows.filter(m=>m.sent_at).length, failed: rows.filter(m=>m.status==="failed").length, delivered: rows.filter(m=>m.delivered_at).length, bounced: rows.filter(m=>m.bounced_at).length, complained: rows.filter(m=>m.complained_at).length, opened: new Set(activity.filter(i=>own.has(i.message_id)&&i.kind==="open").map(i=>i.message_id)).size, clicked: new Set(activity.filter(i=>own.has(i.message_id)&&i.kind==="click").map(i=>i.message_id)).size }
 }
 return { ...summary(production), ...emailReportingMetrics(production,activity), categories: [...new Set(production.map(m=>m.category))].sort().map(category=>({category,...summary(production.filter(m=>m.category===category)),...emailReportingMetrics(production.filter(m=>m.category===category),activity)})), note:"Future sends recorded by the shared email ledger, including order updates, recovery, campaigns and welcome emails. Tests are excluded. Sent means accepted for sending; delivery/bounce/complaint counts require provider events. Historical messages without ledger records are available in Email activity." }
}
