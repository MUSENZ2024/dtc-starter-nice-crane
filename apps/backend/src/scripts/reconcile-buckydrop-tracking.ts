import type { ExecArgs } from "@medusajs/framework/types"
import { runBuckyDropTrackingBatch } from "../jobs/sync-buckydrop-tracking"
// Recovery switch: notices are dispatched by the new worker after deployment.
export default async function reconcileBuckyDropTracking({ container }: ExecArgs) {
  if (process.env.BUCKYDROP_TRACKING_REPAIR_ON_DEPLOY !== "true") return
  const result = await runBuckyDropTrackingBatch(container, { defer_notifications: true })
  const logger = container.resolve("logger")
  logger.info(`[buckydrop] release recovery ${JSON.stringify(result)}`)
  const { data: orders } = await container.resolve("query").graph({ entity: "order",
    filters: { id: ["order_01M8JKQH79V9BR46VZZA4T32TH", "order_01M8NQA5YWBB3KMHR9AEZN8R1S", "order_01M92Q41RMDVB5N95DGW30NRJ9"] },
    fields: ["id", "display_id", "fulfillments.id", "fulfillments.shipped_at", "fulfillments.canceled_at",
      "fulfillments.items.line_item_id", "fulfillments.items.quantity", "fulfillments.labels.tracking_number", "fulfillments.labels.tracking_url"],
  })
  for (const order of orders) logger.info(`[buckydrop] canonical order verification ${JSON.stringify({
    display_id: order.display_id,
    fulfillments: (order.fulfillments ?? []).flatMap(f => f && !f.canceled_at ? [{ id: f.id, shipped_at: f.shipped_at,
      items: f.items, labels: f.labels?.flatMap(l => l ? [{ tracking_number: l.tracking_number, tracking_url: l.tracking_url }] : []) }] : []),
  })}`)
}
