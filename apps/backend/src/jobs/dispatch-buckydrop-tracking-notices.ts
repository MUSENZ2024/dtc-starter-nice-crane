import type { MedusaContainer } from "@medusajs/framework/types"
import { runBuckyDropTrackingBatch } from "./sync-buckydrop-tracking"
import { trackingErrorMessage } from "../lib/buckydrop-tracking-errors"
// Only drains already-verified successful shipment checkpoints. No BuckyDrop calls.
export default async function dispatchBuckyDropTrackingNotices(container: MedusaContainer) {
  try { await runBuckyDropTrackingBatch(container, { notices_only: true }) }
  catch (error) { container.resolve("logger").info(`[buckydrop] notification flush deferred: ${trackingErrorMessage(error)}`) }
}
export const config = { name: "dispatch-buckydrop-tracking-notices", schedule: "* * * * *" }
