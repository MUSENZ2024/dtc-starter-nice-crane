import { createHmac, timingSafeEqual } from "node:crypto"

export type Dashboard = "analytics" | "marketing"
export const isDashboard = (value: unknown): value is Dashboard => value === "analytics" || value === "marketing"
const signature = (payload: string) => {
  const secret = process.env.JWT_SECRET
  if (!secret) throw new Error("JWT_SECRET is required for dashboard access")
  return createHmac("sha256", secret).update("muse-dashboard-handoff:" + payload).digest("base64url")
}
export function createDashboardGrant(dashboard: Dashboard, actor: string) {
  const payload = Buffer.from(JSON.stringify({ dashboard, actor, expires: Date.now() + 60_000 })).toString("base64url")
  return payload + "." + signature(payload)
}
export function verifyDashboardGrant(token: unknown, dashboard: Dashboard) {
  if (typeof token !== "string" || token.length > 2048) return false
  try {
    const [payload, supplied, extra] = token.split(".")
    if (!payload || !supplied || extra) return false
    const actual = Buffer.from(supplied), expected = Buffer.from(signature(payload))
    if (actual.length !== expected.length || !timingSafeEqual(actual, expected)) return false
    const data = JSON.parse(Buffer.from(payload, "base64url").toString())
    return data.dashboard === dashboard && typeof data.actor === "string" && !!data.actor && Number.isFinite(data.expires) && data.expires > Date.now() && data.expires <= Date.now() + 60_000
  } catch { return false }
}
