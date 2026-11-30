import { CHRISTMAS_WELCOME_COPY } from "./christmas-welcome-content"
export function buildWelcomeReport(events: Record<string, any>[]) {
  return Object.entries(CHRISTMAS_WELCOME_COPY).map(([key, copy]) => {
    const own = events.filter(e => e.template_key === key)
    const sent = own.filter(e => e.sent_at)
    const plain = key === "welcome_personal_checkin"
    return { template_key: key, subject: copy.subject, format: plain ? "text/plain" : "text/html + text/plain", scheduled: own.filter(e => e.status === "scheduled").length, sent: sent.length, failed: own.filter(e => e.status === "failed").length, delivered: own.filter(e => e.delivered_at).length, opened: plain ? null : own.filter(e => e.first_opened_at).length, clicked: own.filter(e => e.first_clicked_at).length, open_tracking: !plain }
  })
}
