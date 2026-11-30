import { aucklandDateKey, rate } from "./marketing-reporting"
type Capture = { event_type: string; source: string; session_id_hash: string; device_type: string; occurred_at: Date | string; metadata?: Record<string, unknown> | null }
export function buildPopupReport(events: Capture[]) {
  const rows = events.filter(e => e.source === "welcome_popup")
  const count = (items: Capture[], kind: string) => new Set(items.filter(e => e.event_type === kind).map(e => e.session_id_hash)).size
  const summarize = (items: Capture[]) => {
    const views = count(items, "popup_viewed"), submissions = items.filter(e => e.event_type === "submitted").length
    const success = items.filter(e => e.event_type === "succeeded")
    const newSignups = new Set(success.filter(e => e.metadata?.outcome === "subscribed").map(e => e.session_id_hash)).size
    const completed = new Set(success.map(e => e.session_id_hash)).size
    return { eligible: count(items, "eligible"), views, submissions, completed, new_signups: newSignups, existing_subscribers: success.filter(e => ["already_subscribed", "preference_updated"].includes(String(e.metadata?.outcome))).length, dismissed: count(items, "dismissed"), errors: items.filter(e => e.event_type === "error").length, completion_rate: rate(completed, views), signup_rate: rate(newSignups, views) }
  }
  return { ...summarize(rows), devices: ["mobile", "desktop"].map(device => ({ device, ...summarize(rows.filter(e => e.device_type === device)) })), variants: [...new Set(rows.map(e => String(e.metadata?.variant || "legacy")))].map(variant => ({ variant, ...summarize(rows.filter(e => String(e.metadata?.variant || "legacy") === variant)) })), daily: [...new Set(rows.map(e => aucklandDateKey(e.occurred_at)))].sort().map(date => ({ date, ...summarize(rows.filter(e => aucklandDateKey(e.occurred_at) === date)) })), note: "Client-recorded popup activity. Views and completions use unique browser sessions; submissions and errors count attempts. New signups require a subscribed response. Older events may lack outcome/variant data. Preview mode is excluded." }
}
