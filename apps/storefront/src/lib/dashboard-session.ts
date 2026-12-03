import { createHmac, timingSafeEqual } from "node:crypto"
import type { NextRequest } from "next/server"
export type Dashboard = "analytics" | "marketing"
export const isDashboard = (value: unknown): value is Dashboard => value === "analytics" || value === "marketing"
export const cookieName = (dashboard: Dashboard) => `muse_${dashboard}_medusa`
const secret = (dashboard: Dashboard) => process.env[dashboard === "analytics" ? "MUSE_ANALYTICS_GATE_PASSWORD" : "MUSE_MARKETING_GATE_PASSWORD"]
export function createDashboardSession(dashboard: Dashboard) {
  const key = secret(dashboard)
  if (!key) throw new Error("Dashboard password is not configured")
  const payload = Buffer.from(JSON.stringify({ dashboard, expires: Date.now() + 8 * 60 * 60_000 })).toString("base64url")
  return payload + "." + createHmac("sha256", key).update("muse-dashboard-session:" + payload).digest("base64url")
}
export function hasDashboardSession(request: NextRequest, dashboard: Dashboard) {
  const key = secret(dashboard), token = request.cookies.get(cookieName(dashboard))?.value
  if (!key || !token || token.length > 2048) return false
  try {
    const [payload, supplied, extra] = token.split(".")
    if (!payload || !supplied || extra) return false
    const actual = Buffer.from(supplied), expected = Buffer.from(createHmac("sha256", key).update("muse-dashboard-session:" + payload).digest("base64url"))
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false
    const data = JSON.parse(Buffer.from(payload, "base64url").toString())
    return data.dashboard === dashboard && Number.isFinite(data.expires) && data.expires > Date.now()
  } catch { return false }
}
