import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ABANDONED_CART_MODULE } from "../../../../modules/abandoned-cart"
import type AbandonedCartModuleService from "../../../../modules/abandoned-cart/service"
import type { AbandonedCartSnapshot } from "../../../../lib/abandoned-cart-email"
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service: AbandonedCartModuleService = req.scope.resolve(ABANDONED_CART_MODULE)
  const campaigns = await service.listAbandonedCartCampaigns({}, { take: 10000, order: { created_at: "DESC" } })
  const groups: Record<string, { enrolled: number; first_sent: number; offer_exposed: number; recovered: number; recorded_revenue: number }> = {}
  for (const campaign of campaigns) {
    const snapshot = campaign.snapshot as AbandonedCartSnapshot
    const assignment = snapshot.recovery_assignment
    if (!assignment) continue
    const key = `${assignment.timing_minutes}:${assignment.offer_framing}`
    const group = groups[key] ||= { enrolled: 0, first_sent: 0, offer_exposed: 0, recovered: 0, recorded_revenue: 0 }
    group.enrolled++
    if (campaign.first_email_sent_at) group.first_sent++
    if (Object.values(snapshot.recovery_exposures || {}).some(e => e.sequence === 3 && e.eligible_offer)) group.offer_exposed++
    if (campaign.status === "recovered") { group.recovered++; group.recorded_revenue += Number(campaign.recovered_revenue || 0) }
  }
  res.json({ experiment: "recovery-v2-factorial", groups, truncated: campaigns.length === 10000, note: "Timing and framing are independently assigned per normalized recipient. Framing analysis must be restricted to actual stage-3 eligible-offer exposures. Recorded recovery revenue is attribution, not incremental lift; profit requires cost data. Existing v1 campaigns are excluded." })
}
