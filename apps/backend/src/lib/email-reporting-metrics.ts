type Row = Record<string, any>
export const fraction = (value: number, base: number) => base > 0 ? value / base : null
export function emailReportingMetrics(messages: Row[], interactions: Row[]) {
  const production = messages.filter(m => !m.is_test)
  const sent = production.filter(m => m.sent_at)
  const sentIds = new Set(sent.map(m => m.id))
  const activity = interactions.filter(i => sentIds.has(i.message_id))
  const count = (kind: string) => new Set(activity.filter(i => i.kind === kind).map(i => i.message_id)).size
  const delivered = sent.filter(m => m.delivered_at).length
  // A partial delivery feed is not a valid denominator for all engagement.
  const bounced = sent.filter(m => m.bounced_at).length
  const resolved = sent.filter(m => m.delivered_at || m.bounced_at).length
  const complete = sent.length > 0 && resolved === sent.length
  const base = complete ? delivered : sent.length
  const openedIds = new Set(activity.filter(i => i.kind === "open").map(i => i.message_id))
  const opened = count("open"), clicked = count("click"), complained = sent.filter(m => m.complained_at).length
  return {
    sent: sent.length, delivered, bounced, complained, opened, clicked,
    total_opens: activity.filter(i => i.kind === "open").length,
    total_clicks: activity.filter(i => i.kind === "click").length,
    unsubscribed: count("unsubscribed"),
    open_rate: fraction(opened, base), click_rate: fraction(clicked, base),
    click_to_open_rate: fraction(new Set(activity.filter(i => i.kind === "click" && openedIds.has(i.message_id)).map(i => i.message_id)).size, opened),
    bounce_rate: complete ? fraction(bounced, sent.length) : null,
    complaint_rate: complete ? fraction(complained, sent.length) : null,
    delivery_rate: complete ? fraction(delivered, sent.length) : null,
    unsubscribe_rate: fraction(count("unsubscribed"), base),
    delivery_coverage: fraction(resolved, sent.length), delivery_complete: complete,
    rate_basis: complete ? "recorded delivered messages" : "sent messages (delivery coverage incomplete)",
    observed_proxy_opens: activity.filter(i => i.kind === "open" && i.device === "proxy").length,
    observed_nonproxy_opens: activity.filter(i => i.kind === "open" && i.device !== "proxy" && i.device !== "unknown").length,
    failed: production.filter(m => m.status === "failed").length,
  }
}
export function providerStatus(message: Row, kind: string) {
  if (message.complained_at || kind === "complained") return "complained"
  if (message.bounced_at || kind === "bounced") return "bounced"
  return "delivered"
}
