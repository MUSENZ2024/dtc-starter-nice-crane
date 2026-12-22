import type { ExecArgs } from "@medusajs/framework/types"
import { MARKETING_MODULE } from "../modules/marketing"
import type MarketingModuleService from "../modules/marketing/service"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { isBuckyDropShippingProtection } from "../lib/buckydrop-order"
import { getRemainingItemQuantities } from "../lib/shipment-email-items"

// Read-only audit of the reported combined parcel, executed once by Cloud.
export default async function verifyCombinedParcel({ container }: ExecArgs) {
  const query = container.resolve("query")
  const { data: orders } = await query.graph({ entity: "order", filters: { display_id: "1400" }, fields: [
    "id", "display_id", "items.id", "items.product_title", "items.product_id", "items.product_handle", "items.variant_id", "items.variant_title", "items.quantity", "items.detail.quantity", "items.unit_price",
    "fulfillments.id", "fulfillments.shipped_at", "fulfillments.canceled_at", "fulfillments.items.line_item_id", "fulfillments.items.quantity", "fulfillments.labels.tracking_number", "fulfillments.labels.tracking_url",
  ] })
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  for (const order of orders) {
    const records = await svc.listBuckyDropShopOrders({ order_id: order.id })
    const physical = (order.items ?? []).filter(item => item && !isBuckyDropShippingProtection(item))
    const remaining = getRemainingItemQuantities({ orderItems: physical as any, fulfillments: order.fulfillments as any, currentFulfillmentId: "" })
    const marketing: MarketingModuleService = container.resolve(MARKETING_MODULE)
    const notices = await marketing.listEmailMessages({ source_event_id: "buckydrop-tracking:bdso_01MA0DCPRAA5D78TAJ4SG26A25:PG5125323677001:EB872829522CN" }, { take: 5 })
    container.resolve("logger").info(`[buckydrop] combined parcel verification ${JSON.stringify({ order_id: order.id, display_id: order.display_id, items: order.items, fulfillments: order.fulfillments, remaining_physical_items: Object.fromEntries(remaining), prior_notices: notices.map(n => ({ subject: n.subject, status: n.status, sent_at: n.sent_at })), tracking: records.map(record => record.tracking) })}`)
  }
}
