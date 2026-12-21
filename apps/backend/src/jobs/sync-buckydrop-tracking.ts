import type { MedusaContainer, ILockingModule } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { syncBuckyDropTrackingWorkflow } from "../workflows/sync-buckydrop-tracking"
import { trackingErrorMessage } from "../lib/buckydrop-tracking-errors"

export async function runBuckyDropTrackingBatch(container: MedusaContainer, options: { defer_notifications?: boolean; notices_only?: boolean } = {}) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  if (!svc.credentials.appCode || process.env.BUCKYDROP_TRACKING_SYNC_ENABLED !== "true") return
  const logger = container.resolve("logger")
  const lock: ILockingModule = container.resolve(Modules.LOCKING)
  return lock.execute("buckydrop-tracking-batch", async () => {
    const totals = { checked: 0, synced: 0, waiting: 0, held: 0, failed: 0 }
    for (let skip = 0; ; skip += 50) {
      const records = await svc.listBuckyDropShopOrders(
        { status: ["submitted", "created", "shipped"] }, { take: 50, skip, order: { id: "ASC" } })
      for (const record of records) {
        if (options.notices_only) {
          const state = record.tracking as { parcels?: Record<string, { notification_state?: string }> } | null
          if (!Object.values(state?.parcels ?? {}).some(p => p.notification_state === "pending" || p.notification_state === "queued")) continue
        }
        try {
          const { result } = await syncBuckyDropTrackingWorkflow(container).run({ input: { record_id: record.id, order_id: record.order_id, ...options } })
          totals.checked++
          for (const key of ["synced", "waiting", "held", "failed"] as const) totals[key] += result[key]
        } catch (error) {
          totals.failed++
          logger.warn(`[buckydrop] tracking failed ${record.partner_order_no}: ${trackingErrorMessage(error)}`)
        }
      }
      if (records.length < 50) break
    }
    if (!options.notices_only || totals.checked) logger.info(`[buckydrop] ${options.notices_only ? "notification" : "sync"} batch ${JSON.stringify(totals)}`)
    return totals
  }, { timeout: 1, expire: 900 })
}
export default async function syncBuckyDropTracking(container: MedusaContainer) {
  try { await runBuckyDropTrackingBatch(container) }
  catch (error) { container.resolve("logger").warn(`[buckydrop] sync batch deferred: ${trackingErrorMessage(error)}`) }
}
export const config = { name: "sync-buckydrop-tracking", schedule: "17 * * * *" }
