import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BUCKYDROP_MODULE } from "../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../modules/buckydrop/service"
import { BUCKYDROP_TRACKING_DELAY_MS, MUSE_TRACKING_URL } from "../../../../lib/buckydrop-tracking-policy"

// Read-only operational verification. All /admin routes require Medusa authentication.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const [records, count] = await svc.listAndCountBuckyDropShopOrders({}, { take: 20, order: { id: "DESC" } })
  res.json({
    enabled: process.env.BUCKYDROP_TRACKING_SYNC_ENABLED === "true",
    configured: Boolean(svc.credentials.appCode && svc.credentials.appSecret && svc.credentials.baseUrl),
    tracking_url: MUSE_TRACKING_URL,
    minimum_delay_hours: BUCKYDROP_TRACKING_DELAY_MS / 3600000,
    physical_carrier_scan_required: true,
    schedule: "17 * * * *",
    linked_order_count: count,
    sample: records.map(record => ({ order_id: record.order_id, status: record.status, tracking: record.tracking })),
  })
}
