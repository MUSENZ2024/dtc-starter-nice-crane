import type { MedusaContainer } from "@medusajs/framework/types"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { syncBuckyDropTrackingWorkflow } from "../workflows/sync-buckydrop-tracking"

export default async function syncBuckyDropTracking(container: MedusaContainer) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  if (!svc.credentials.appCode || process.env.BUCKYDROP_TRACKING_SYNC_ENABLED !== "true") return
  const logger = container.resolve("logger")
  for (let skip = 0; ; skip += 50) {
    const records = await svc.listBuckyDropShopOrders(
      { status: ["submitted", "created", "shipped"] }, { take: 50, skip, order: { id: "ASC" } })
    for (const record of records) {
      try {
        await syncBuckyDropTrackingWorkflow(container).run({ input: { record_id: record.id } })
      } catch (error) {
        logger.warn(`[buckydrop] tracking sync failed for ${record.order_id}: ${error instanceof Error ? error.message : "unknown error"}`)
      }
    }
    if (records.length < 50) break
  }
}

export const config = { name: "sync-buckydrop-tracking", schedule: "17 * * * *" }
