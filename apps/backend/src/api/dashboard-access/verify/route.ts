import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { isDashboard, verifyDashboardGrant } from "../../../lib/dashboard-access"

export async function POST(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const body = req.body as { dashboard?: unknown; token?: unknown } | undefined
  if (!body || !isDashboard(body.dashboard) || !verifyDashboardGrant(body.token, body.dashboard)) return res.status(401).json({ message: "Invalid or expired dashboard access" })
  return res.json({ dashboard: body.dashboard })
}
