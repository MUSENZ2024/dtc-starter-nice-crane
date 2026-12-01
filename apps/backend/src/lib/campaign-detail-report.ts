import { emailReportingMetrics, fraction } from "./email-reporting-metrics"
import { aucklandDateKey, numberValue } from "./marketing-reporting"
type Row = Record<string, any>
export const buildCampaignDetailReport = ({ campaign, messages, interactions, recipients, events, attributions, legacy = false }: { campaign: Row; messages: Row[]; interactions: Row[]; recipients: Row[]; events: Row[]; attributions: Row[]; legacy?: boolean }) => {
  const production = messages.filter(m => !m.is_test)
  const ids = new Set(production.map(m => m.id))
  const activity = interactions.filter(i => ids.has(i.message_id))
  const sent = production.filter(m => m.sent_at)
  const observed = (kind: string) => activity.filter(i => i.kind === kind)
  const distinct = (kind: string) => new Set(observed(kind).map(i => i.message_id)).size
  const delivered = production.filter(m => m.delivered_at).length
  const measured = emailReportingMetrics(messages, interactions)
  const denominator = measured.delivery_complete ? delivered : sent.length
  const ratio = (n: number, d = denominator) => d ? n / d : null
  const orders = [...new Map(attributions.filter(a => a.campaign_id === campaign.id && a.event_type !== "unattributed").map(a => [a.order_id, a])).values()]
  const unique = (rows: Row[]) => new Set(rows.map(r => r.message_id)).size
  const linkMap = new Map<string, Row[]>()
  for (const row of observed("click")) { const url = row.destination || "Unknown destination"; const bucket = linkMap.get(url) || []; bucket.push(row); linkMap.set(url, bucket) }
  const legacySent = events.filter(e => e.sent_at || ["sent", "delivered", "opened", "clicked"].includes(e.status)).length
  const legacyOpened = events.filter(e => e.first_opened_at || ["opened", "clicked"].includes(e.status)).length
  const legacyClicked = events.filter(e => e.first_clicked_at || e.status === "clicked").length
  const summary = {
    ...measured,
    attempted: production.length || recipients.filter(r => !["excluded", "cancelled", "scheduled"].includes(r.status)).length,
    sent: sent.length || legacySent, delivered: delivered || events.filter(e => e.delivered_at).length,
    opened: distinct("open") || legacyOpened, clicked: distinct("click") || legacyClicked,
    total_opens: legacy ? null : observed("open").length, total_clicks: legacy ? null : observed("click").length,
    bounced: production.filter(m => m.bounced_at).length || events.filter(e => e.status === "bounced").length,
    complained: production.filter(m => m.complained_at).length || events.filter(e => e.status === "complained").length,
    unsubscribed: distinct("unsubscribed"), skipped: recipients.filter(r => ["excluded", "cancelled"].includes(r.status)).length,
    failed: production.filter(m => m.status === "failed").length || recipients.filter(r => r.status === "failed").length,
    orders: orders.length, revenue: orders.filter(a => !a.currency_code || a.currency_code.toLowerCase() === "nzd").reduce((sum, a) => sum + numberValue(a.amount), 0),
    open_rate: ratio(distinct("open")), click_rate: ratio(distinct("click")), conversion_rate: ratio(new Set(orders.map(a => a.subscriber_id || a.email_event_id || a.order_id)).size),
    revenue_per_recipient: fraction(orders.filter(a => (a.currency_code || "nzd").toLowerCase() === "nzd").reduce((sum,a) => sum + numberValue(a.amount), 0), sent.length),
    average_order_value: fraction(orders.filter(a => (a.currency_code || "nzd").toLowerCase() === "nzd").reduce((sum,a) => sum + numberValue(a.amount), 0), orders.filter(a => (a.currency_code || "nzd").toLowerCase() === "nzd").length),
  }
  if (!production.length) {
    const base = summary.delivered || summary.sent
    summary.open_rate = base ? summary.opened / base : null
    summary.click_rate = base ? summary.clicked / base : null
  }
  const rows = recipients.map(recipient => {
    const mine = production.filter(m => m.email.toLowerCase() === String(recipient.email).toLowerCase())
    const mineIds = new Set(mine.map(m => m.id)); const mineActivity = activity.filter(i => mineIds.has(i.message_id))
    const event = events.find(e => e.id === recipient.email_event_id || e.subscriber_id === recipient.subscriber_id)
    const ownOrders = orders.filter(a => a.subscriber_id === recipient.subscriber_id)
    return { id: recipient.id, email: recipient.email, name: event?.subscriber ? [event.subscriber.first_name, event.subscriber.last_name].filter(Boolean).join(" ") : "", status: mine.some(m => m.complained_at) ? "complained" : mine.some(m => m.bounced_at) ? "bounced" : mine.some(m => m.delivered_at) ? "delivered" : event?.status || recipient.status,
      opens: mine.length ? mineActivity.filter(i => i.kind === "open").length : null, clicks: mine.length ? mineActivity.filter(i => i.kind === "click").length : null,
      opened: mineActivity.some(i => i.kind === "open") || Boolean(event?.first_opened_at), clicked: mineActivity.some(i => i.kind === "click") || Boolean(event?.first_clicked_at),
      unsubscribed: mineActivity.some(i => i.kind === "unsubscribed"), conversions: ownOrders.length, revenue: ownOrders.filter(a => (a.currency_code || "nzd").toLowerCase() === "nzd").reduce((sum, a) => sum + numberValue(a.amount), 0),
      activity: mineActivity.slice().sort((a,b) => +new Date(b.occurred_at)-+new Date(a.occurred_at)).slice(0,100).map(i => ({kind:i.kind,occurred_at:i.occurred_at,destination:i.destination||null,device:i.device||"unknown",source:i.source||"tracking"})),
      sent_at: mine.find(m => m.sent_at)?.sent_at || event?.sent_at || null, last_activity_at: mineActivity.sort((a,b) => +new Date(b.occurred_at)-+new Date(a.occurred_at))[0]?.occurred_at || event?.first_clicked_at || event?.first_opened_at || event?.sent_at || null,
      error: mine.find(m => m.error)?.error || event?.last_error || recipient.exclusion_reason || null,
    }
  })
  const domains = [...new Set(rows.map(r => String(r.email).split("@")[1] || "unknown"))].map(domain => { const mine = rows.filter(r => String(r.email).endsWith("@"+domain)); return { domain, recipients: mine.length, opened: mine.filter(r => r.opened).length, clicked: mine.filter(r => r.clicked).length, delivered: mine.filter(r => r.status === "delivered").length, bounced: mine.filter(r => r.status === "bounced").length, complained: mine.filter(r => r.status === "complained").length } })
  const timeline = new Map<string, Row>()
  const bucket = (value: string) => { const date = aucklandDateKey(value); if(!timeline.has(date))timeline.set(date,{date,sent:0,delivered:0,opened:0,clicked:0,orders:0});return timeline.get(date)! }
  for(const m of sent)bucket(m.sent_at).sent++
  for(const i of activity) { const field = ({open:"opened",click:"clicked",delivered:"delivered"} as Record<string,string>)[i.kind];if(field)bucket(i.occurred_at)[field]++ }
  for(const a of orders)bucket(a.occurred_at).orders++
  return { campaign: { id: campaign.id, name: campaign.name, subject: campaign.subject, preview_text: campaign.preview_text, sender: campaign.sender, status: campaign.status, scheduled_at: campaign.scheduled_at, started_at: campaign.started_at, completed_at: campaign.completed_at, audience_snapshot_count: campaign.audience_snapshot_count, excluded_snapshot_count: campaign.excluded_snapshot_count }, summary, recipients: rows, links: [...linkMap].map(([url,list])=>({url,unique_clicks:unique(list),total_clicks:list.length,click_share:fraction(list.length,observed("click").length),recipient_click_rate:fraction(unique(list),sent.length),recipients:[...new Set(list.map(i=>production.find(m=>m.id===i.message_id)?.email).filter(Boolean))]})),
    revenue_by_currency: [...new Set(orders.map(a => (a.currency_code || "nzd").toLowerCase()))].map(currency => ({currency,orders:orders.filter(a => (a.currency_code || "nzd").toLowerCase() === currency).length,revenue:orders.filter(a => (a.currency_code || "nzd").toLowerCase() === currency).reduce((sum,a) => sum+numberValue(a.amount),0)})),
    conversions: orders.map(a=>({order_id:a.order_id,email:a.subscriber?.email||recipients.find(r=>r.subscriber_id===a.subscriber_id)?.email||null,amount:numberValue(a.amount),currency:a.currency_code,rule:a.event_type,occurred_at:a.occurred_at})),
    timeline:[...timeline.values()].sort((a,b)=>a.date.localeCompare(b.date)), domains,
    devices: ["desktop","mobile","proxy","unknown"].map(device=>({device,opens:observed("open").filter(i=>(i.device||"unknown")===device).length})),
    live: activity.slice().sort((a,b)=>+new Date(b.occurred_at)-+new Date(a.occurred_at)).slice(0,100).map(i=>({kind:i.kind,email:production.find(m=>m.id===i.message_id)?.email||null,occurred_at:i.occurred_at,destination:i.destination,device:i.device})),
    coverage: { detailed_tracking: !legacy && production.length>0, first_tracked_send: sent.map(m=>m.sent_at).sort()[0]||null, legacy, delivery_events: delivered>0, delivery_complete: measured.delivery_complete, delivery_coverage: measured.delivery_coverage, country: false, note: "Historical total opens, per-link events, country and device details cannot be reconstructed when they were not collected. Opens and clicks may include privacy proxies or security scanners." }, generated_at:new Date().toISOString(),
  }
}
