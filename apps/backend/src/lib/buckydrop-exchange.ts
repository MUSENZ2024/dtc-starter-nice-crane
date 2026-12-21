import { createHash } from "crypto"
import type { MedusaContainer } from "@medusajs/framework/types"
import { MedusaError } from "@medusajs/framework/utils"
import { buildShopOrderPayload, type OrderForBuckyDrop, type VariantMapRow } from "./buckydrop-order"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"

type OrderItem = NonNullable<OrderForBuckyDrop["items"]>[number]
export type ExchangeForBuckyDrop = {
  id: string; order_id: string; display_id?: number; canceled_at?: string | null
  additional_items: { item_id: string; quantity: unknown }[]
}
export const exchangePartnerOrderNo = (exchangeId: string) =>
  `MUSE-X-${createHash("sha256").update(exchangeId).digest("hex").slice(0, 25)}`
export const payloadFingerprint = (payload: Record<string, unknown>) =>
  createHash("sha256").update(JSON.stringify(payload)).digest("hex")

export function exchangeOrderItems(order: OrderForBuckyDrop, exchange: ExchangeForBuckyDrop): OrderItem[] {
  if (exchange.order_id !== order.id || exchange.canceled_at) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Exchange does not belong to this order or is canceled")
  }
  return exchange.additional_items.map(line => {
    const item = order.items?.find(item => item.id === line.item_id)
    if (!item) throw new MedusaError(MedusaError.Types.INVALID_DATA, "Replacement item is missing from the confirmed order")
    // Exchange quantity, never the total quantity accumulated on the order.
    return { ...item, quantity: line.quantity, detail: { quantity: line.quantity } }
  })
}

export async function previewBuckyDropExchange(container: MedusaContainer, orderId: string, exchangeId: string) {
  const query = container.resolve("query")
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const { data: orders } = await query.graph({ entity: "order", filters: { id: orderId }, fields: [
    "id", "display_id", "status", "email", "currency_code", "shipping_address.*",
    "items.id", "items.title", "items.product_title", "items.variant_id", "items.quantity",
    "items.unit_price", "items.thumbnail", "items.product_id", "items.product_handle",
  ] })
  const order = orders[0] as (OrderForBuckyDrop & { status: string }) | undefined
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Order not found")
  if (order.status === "canceled") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Order is canceled")
  const { data: exchanges } = await query.graph({ entity: "order_exchange", filters: { id: exchangeId, order_id: orderId },
    fields: ["id", "order_id", "display_id", "canceled_at", "additional_items.item_id", "additional_items.quantity"] })
  const exchange = exchanges[0] as ExchangeForBuckyDrop | undefined
  if (!exchange) throw new MedusaError(MedusaError.Types.NOT_FOUND, "Exchange not found on this order")
  const { data: changes } = await query.graph({ entity: "order_change", filters: { exchange_id: exchangeId, order_id: orderId },
    fields: ["id", "status", "confirmed_at", "canceled_at"] })
  if (!changes.some(change => change.status === "confirmed" && change.confirmed_at && !change.canceled_at)) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "Confirm the exchange in Medusa before submitting its replacements")
  }
  const items = exchangeOrderItems(order, exchange)
  const variantIds = [...new Set(items.flatMap(i => i.variant_id ? [i.variant_id] : []))]
  const maps = variantIds.length ? await svc.listBuckyDropVariantMaps({ variant_id: variantIds, active: true }, { take: variantIds.length }) : []
  const payload = buildShopOrderPayload({ ...order, items }, maps as VariantMapRow[])
  payload.partnerOrderNo = exchangePartnerOrderNo(exchange.id)
  payload.partnerOrderNoName = `MUSE #${order.display_id ?? order.id} exchange #${exchange.display_id ?? exchange.id}`.slice(0, 64)
  payload.orderRemark = [`Replacement for MUSE #${order.display_id ?? order.id}; exchange ${exchange.id}`, payload.orderRemark].filter(Boolean).join("; ").slice(0, 500)
  return { payload, fingerprint: payloadFingerprint(payload), exchange, itemBindings: items.map(item => ({ item_id: item.id, sku_code: maps.find(map => map.variant_id === item.variant_id)?.sku_code })) }
}
