import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { createDashboardGrant, isDashboard } from "../../../lib/dashboard-access"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const dashboard = req.query.dashboard
  if (!isDashboard(dashboard)) return res.status(400).json({ message: "Invalid dashboard" })
  // Only an interactive authenticated Medusa user can create a handoff.
  if (req.auth_context.actor_type !== "user" || !req.auth_context.actor_id) return res.status(403).json({ message: "Medusa user login required" })
  const token = createDashboardGrant(dashboard, req.auth_context.actor_id)
  return res.json({ url: `https://musenz.com/${dashboard}#medusa=${encodeURIComponent(token)}` })
}
