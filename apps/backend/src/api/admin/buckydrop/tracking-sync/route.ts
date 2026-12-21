import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BUCKYDROP_MODULE } from "../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../modules/buckydrop/service"
import type { TrackingSyncState } from "../../../../workflows/steps/sync-buckydrop-tracking"
import { BUCKYDROP_TRACKING_DELAY_MS, MUSE_TRACKING_URL } from "../../../../lib/buckydrop-tracking-policy"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 20))
  const offset = Math.max(0, Number(req.query.offset) || 0)
  const [records, count] = await svc.listAndCountBuckyDropShopOrders({}, { take: limit, skip: offset, order: { id: "DESC" } })
  const summary = { linked_orders: count, observed_parcels: 0, synced_parcels: 0, waiting_parcels: 0, held_parcels: 0, error_records: 0, pending_notifications: 0 }
  for (let skip = 0; skip < count; skip += 100) {
    const batch = await svc.listBuckyDropShopOrders({}, { take: 100, skip, order: { id: "ASC" } })
    for (const record of batch) {
      const state = record.tracking as TrackingSyncState | null
      if (state?.last_error) summary.error_records++
      for (const p of Object.values(state?.parcels ?? {})) {
        summary.observed_parcels++
        if (p.synced_at) summary.synced_parcels++
        else if (p.last_error) summary.held_parcels++
        else summary.waiting_parcels++
        if (p.notification_state === "pending") summary.pending_notifications++
      }
    }
  }
  res.json({ version: 2, enabled: process.env.BUCKYDROP_TRACKING_SYNC_ENABLED === "true",
    configured: Boolean(svc.credentials.appCode && svc.credentials.appSecret && svc.credentials.baseUrl),
    tracking_url: MUSE_TRACKING_URL, minimum_delay_hours: BUCKYDROP_TRACKING_DELAY_MS / 3600000,
    physical_carrier_scan_required: true, schedule: "17 * * * *", linked_order_count: count,
    limit, offset, summary,
    sample: records.map(record => ({ record_id: record.id, order_id: record.order_id, partner_order_no: record.partner_order_no, status: record.status, tracking: record.tracking })),
  })
}
