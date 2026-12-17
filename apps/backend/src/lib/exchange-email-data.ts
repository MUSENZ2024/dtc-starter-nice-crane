import type { MedusaContainer } from "@medusajs/framework/types"
import { ORDER_PREPARING_FIELDS, formatAddressLines, type PreparingEmailOrder } from "./order-preparing-email"
import { resolveLineItemImages } from "./resolve-line-item-image"
import type { ExchangeEmailProps, ExchangeEmailStage } from "../emails/ExchangeEmailTemplate"

export type ExchangeEmailData = {
  id: string; order_id: string; display_id?: number; canceled_at?: string | Date | null;
  additional_items: { item_id: string; quantity: unknown }[]
}
export async function loadExchangeEmailData(container: MedusaContainer, exchangeId: string) {
  const query = container.resolve("query")
  const { data: exchanges } = await query.graph({ entity: "order_exchange", filters: { id: exchangeId },
    fields: ["id", "order_id", "display_id", "canceled_at", "additional_items.item_id", "additional_items.quantity"] })
  const exchange = exchanges[0] as ExchangeEmailData | undefined
  if (!exchange) return null
  const { data: orders } = await query.graph({ entity: "order", filters: { id: exchange.order_id },
    fields: [...ORDER_PREPARING_FIELDS, "status", "shipping_address.country_code"] })
  const order = orders[0] as (PreparingEmailOrder & { status: string; shipping_address?: PreparingEmailOrder["shipping_address"] & { country_code?: string | null } }) | undefined
  if (!order) return null
  return { exchange, order }
}
export async function buildExchangeEmailProps(container: MedusaContainer, exchange: ExchangeEmailData,
  order: PreparingEmailOrder, stage: ExchangeEmailStage, subset?: Map<string, number>, trackingNumber?: string): Promise<ExchangeEmailProps> {
  const quantities = subset ?? new Map(exchange.additional_items.map(line => [line.item_id, Number(line.quantity)]))
  const lines = (order.items ?? []).filter(item => quantities.has(item.id))
  if (!lines.length || lines.some(line => !Number.isInteger(quantities.get(line.id)) || quantities.get(line.id)! <= 0)) throw new Error("Exchange replacement quantities are missing or invalid")
  const images = await resolveLineItemImages(lines, container.resolve("query"))
  const address = formatAddressLines(order.shipping_address)
  return { stage, customerName: order.shipping_address?.first_name || "there", customerEmail: order.email || "",
    orderNumber: String(order.display_id), exchangeNumber: String(exchange.display_id ?? exchange.id),
    items: lines.map(line => ({ id: line.id, title: line.product_title || "Replacement item", variantTitle: line.variant_title,
      quantity: quantities.get(line.id)!, unitPrice: Number(line.unit_price), thumbnail: images[line.id], fulfillmentType: "standard" })),
    addressLines: address.lines, phone: address.phone, trackingNumber,
    trackingUrl: trackingNumber ? `https://musenz.com/track?number=${encodeURIComponent(trackingNumber)}` : undefined,
  }
}

// Classify by replacement line identity, including an exchange that predates this
// email flow. Never let the normal order email accidentally describe a replacement.
export async function exchangeIdForShipment(container: MedusaContainer, orderId: string,
  items: { line_item_id?: string | null }[] | null | undefined): Promise<string | null> {
  const query = container.resolve("query")
  const { data } = await query.graph({ entity: "order_exchange", filters: { order_id: orderId },
    fields: ["id", "additional_items.item_id"] })
  const ids = new Set((items ?? []).flatMap(item => item.line_item_id ? [item.line_item_id] : []))
  const matches = data.filter(exchange => exchange.additional_items.some(line => line && ids.has(line.item_id)))
  if (matches.length > 1) throw new Error("Shipment contains multiple exchanges; email needs review")
  return matches[0]?.id ?? null
}
