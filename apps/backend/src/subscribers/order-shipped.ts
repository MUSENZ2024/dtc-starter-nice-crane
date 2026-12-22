import { isBuckyDropShippingProtection } from "../lib/buckydrop-order"
import { MARKETING_MODULE } from "../modules/marketing"
import type MarketingModuleService from "../modules/marketing/service"
import { syncBuckyDropTrackingWorkflow } from "../workflows/sync-buckydrop-tracking"
import { exchangeIdForShipment } from "../lib/exchange-email-data"
import { processExchangeEmailsWorkflow } from "../workflows/process-exchange-emails"
import { sendTrackedEmail } from "../lib/send-tracked-email"
import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { render, pretty } from "@react-email/render"
import type { EmailItem } from "../emails/OrderConfirmationTemplate"
import getOrderShippedTemplate from "../emails/order-shipped"
import { resolveLineItemImages } from "../lib/resolve-line-item-image"
import { getRemainingItemQuantities, getShipmentItemQuantities, type FulfillmentReference } from "../lib/shipment-email-items"

type FulfillmentType = "nzstock" | "standard"

type FulfillmentEventData = {
  id?: string
  fulfillment_id?: string
  no_notification?: boolean
  buckydrop_fulfillment_ids?: string[]
  tracking_number?: string
  buckydrop_record_id?: string
  buckydrop_order_id?: string
  buckydrop_package_code?: string
  notification_key?: string
}

type OrderLine = {
  id: string
  product_title: string
  title?: string | null
  product_id?: string | null
  product_handle?: string | null
  variant_id?: string | null
  variant_title?: string | null
  quantity: number
  unit_price: number
  thumbnail?: string | null
  metadata?: Record<string, unknown> | null
  variant?: {
    thumbnail?: string | null
    images?: { id?: string | null }[] | null
    product?: {
      id?: string | null
      thumbnail?: string | null
      images?: { id?: string | null; url?: string | null; rank?: number | null }[] | null
    } | null
  } | null
}

type AddressFields = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

type FulfillmentLabel = {
  tracking_number?: string | null
  tracking_url?: string | null
  label_url?: string | null
}

type FulfillmentOrder = {
  id: string
  email?: string | null
  display_id: number | string
  currency_code: string
  items?: OrderLine[] | null
  shipping_methods?: { name?: string | null }[] | null
  shipping_address?: AddressFields | null
  fulfillments?: FulfillmentReference[] | null
}

function formatAddressLines(address?: AddressFields | null): { lines: string[]; phone: string | null } {
  const lines = [
    [address?.first_name, address?.last_name].filter(Boolean).join(" "),
    address?.address_1,
    address?.address_2,
    [address?.city, address?.province, address?.postal_code].filter(Boolean).join(" "),
    address?.country_code?.toUpperCase() === "NZ" ? "New Zealand" : address?.country_code,
  ].filter((line): line is string => Boolean(line))

  return { lines: lines.length ? lines : ["Your delivery address"], phone: address?.phone || null }
}

function toNumber(value: unknown): number {
  if (typeof value === "number") {
    return value
  }
  if (value && typeof value === "object" && "numeric_" in (value as Record<string, unknown>)) {
    return Number((value as { numeric_: unknown }).numeric_) || 0
  }
  const coerced = Number(value)
  return Number.isFinite(coerced) ? coerced : 0
}

const getFulfillmentType = (metadata?: Record<string, unknown> | null): FulfillmentType =>
  metadata?.fulfillment_type === "nzstock" ? "nzstock" : "standard"

function getShippingMethodLabel(shippingMethodName?: string | null): string {
  return shippingMethodName?.toLowerCase().includes("express") ? "Express Delivery" : "Standard Delivery"
}

function getTrackingUrl(trackingNumber: string, trackingUrl?: string | null): string {
  if (trackingUrl) {
    return trackingUrl
  }
  return `https://musenz.com/track?number=${encodeURIComponent(trackingNumber)}`
}

const FULFILLMENT_EMAIL_FIELDS = [
  "id",
  "labels.tracking_number",
  "labels.tracking_url",
  "labels.label_url",
  "items.line_item_id",
  "items.quantity",
  "order.id",
  "order.email",
  "order.display_id",
  "order.currency_code",
  "order.items.id",
  "order.items.product_title",
  "order.items.title",
  "order.items.product_id",
  "order.items.product_handle",
  "order.items.variant_id",
  "order.items.detail.quantity",
  "order.items.variant_title",
  "order.items.quantity",
  "order.items.unit_price",
  "order.items.thumbnail",
  "order.items.metadata",
  "order.items.variant.thumbnail",
  "order.items.variant.images.id",
  "order.items.variant.product.id",
  "order.items.variant.product.thumbnail",
  "order.items.variant.product.images.id",
  "order.items.variant.product.images.url",
  "order.items.variant.product.images.rank",
  "order.fulfillments.id",
  "order.fulfillments.shipped_at",
  "order.fulfillments.canceled_at",
  "order.fulfillments.items.line_item_id",
  "order.fulfillments.items.quantity",
  "order.shipping_methods.name",
  "order.shipping_address.first_name",
  "order.shipping_address.last_name",
  "order.shipping_address.address_1",
  "order.shipping_address.address_2",
  "order.shipping_address.city",
  "order.shipping_address.province",
  "order.shipping_address.postal_code",
  "order.shipping_address.country_code",
  "order.shipping_address.phone",
] as const

export default async function orderShippedHandler({
  event: { data },
  container,
}: SubscriberArgs<FulfillmentEventData>) {
  const logger = container.resolve("logger")
  const query = container.resolve("query")

  const acknowledgeNotice = async () => {
    if (data.notification_key && data.buckydrop_record_id && data.buckydrop_order_id && data.buckydrop_package_code && data.tracking_number) {
      await syncBuckyDropTrackingWorkflow(container).run({ input: {
        record_id: data.buckydrop_record_id, order_id: data.buckydrop_order_id,
        acknowledge_notice: { package_code: data.buckydrop_package_code, tracking_number: data.tracking_number },
      } })
    }
  }
  try {
    if (data.no_notification) {
      logger.info("Skipping shipped email: shipment notification was disabled.")
      return
    }

    const fulfillmentId = data.id || data.fulfillment_id
    if (!fulfillmentId) {
      logger.warn("Skipping shipped email: fulfillment event had no fulfillment id.")
      return
    }

    const { data: fulfillments } = await query.graph({
      entity: "fulfillment",
      fields: FULFILLMENT_EMAIL_FIELDS as unknown as string[],
      filters: { id: fulfillmentId },
    })

    const fulfillment = fulfillments[0] as
      | {
          id: string
          labels?: FulfillmentLabel[] | null
          items?: FulfillmentReference["items"]
          order?: FulfillmentOrder | null
        }
      | undefined

    if (fulfillment && data.buckydrop_fulfillment_ids?.length) {
      const { data: related } = await query.graph({ entity: "fulfillment", filters: { id: data.buckydrop_fulfillment_ids },
        fields: ["id", "shipped_at", "canceled_at", "items.line_item_id", "items.quantity", "order.id", "labels.tracking_number"],
      })
      if (related.length !== data.buckydrop_fulfillment_ids.length || related.some(f =>
        !f.shipped_at || f.canceled_at || f.order?.id !== fulfillment.order?.id ||
        !f.labels?.some(l => l.tracking_number === data.tracking_number))) {
        throw new Error("BuckyDrop shipment notification group failed verification")
      }
      fulfillment.items = related.flatMap(f => f.items ?? [])
    }
    const label = fulfillment?.labels?.find((entry) => data.tracking_number
      ? entry.tracking_number === data.tracking_number : entry.tracking_number)
    const trackingNumber = label?.tracking_number?.trim()

    if (!fulfillment || !trackingNumber) {
      logger.info(`Skipping shipped email for fulfillment ${fulfillmentId}: no tracking number label yet.`)
      return
    }

    const order = fulfillment.order
    if (!order?.email) {
      logger.warn(`Skipping shipped email for fulfillment ${fulfillmentId}: no order email.`)
      return
    }

    const exchangeId = await exchangeIdForShipment(container, order.id, fulfillment.items)
    if (exchangeId) {
      await processExchangeEmailsWorkflow(container).run({ input: { exchange_id: exchangeId } })
      await acknowledgeNotice()
      return
    }

    const shippingAddress = order.shipping_address
    const addressDetail = formatAddressLines(shippingAddress)
    const shippingMethodLabel = getShippingMethodLabel(order.shipping_methods?.[0]?.name)

    const physicalItems = (order.items || []).filter(item => !isBuckyDropShippingProtection(item))
    const itemThumbnails = await resolveLineItemImages(physicalItems, query)
    const fulfillmentItems = getShipmentItemQuantities(fulfillment.items)
    const remainingItems = getRemainingItemQuantities({
      orderItems: physicalItems,
      fulfillments: order.fulfillments || [],
      currentFulfillmentId: fulfillmentId,
      currentFulfillmentIds: data.buckydrop_fulfillment_ids,
    })
    const toEmailItem = (item: OrderLine, quantity: number): EmailItem => ({
      id: item.id,
      title: item.product_title,
      variantTitle: item.variant_title,
      quantity,
      unitPrice: toNumber(item.unit_price),
      thumbnail: itemThumbnails[item.id],
      fulfillmentType: getFulfillmentType(item.metadata),
    })
    const items = physicalItems
      .filter((item) => fulfillmentItems.has(item.id))
      .map((item) => toEmailItem(item, fulfillmentItems.get(item.id) || 1))
    const itemsStillToCome = physicalItems
      .filter((item) => remainingItems.has(item.id))
      .map((item) => toEmailItem(item, remainingItems.get(item.id) || 1))

    if (!items.length) {
      logger.warn(`Skipping shipped email for fulfillment ${fulfillmentId}: no fulfillment line items.`)
      return
    }

    const fulfillmentType = items.some((item) => item.fulfillmentType === "nzstock") ? "nzstock" : "standard"
    const trackingUrl = getTrackingUrl(trackingNumber, label?.tracking_url)
    const notificationModule = container.resolve("notification")

    const html = await pretty(
      await render(
        getOrderShippedTemplate({
          customerName: shippingAddress?.first_name || "there",
          customerEmail: order.email,
          displayId: String(order.display_id),
          currencyCode: order.currency_code,
          shippingMethodLabel,
          carrierName: "International courier",
          trackingNumber,
          trackingUrl,
          shippedAt: new Date().toLocaleDateString("en-NZ", { day: "numeric", month: "long", year: "numeric" }),
          estimatedDeliveryLabel: "",
          addressLines: addressDetail.lines,
          phone: addressDetail.phone,
          items,
          itemsStillToCome,
          fulfillmentType,
          currentStage: fulfillmentType === "nzstock" ? "shipped" : "international_transit",
        })
      )
    )

    if (data.notification_key) {
      const marketing: MarketingModuleService = container.resolve(MARKETING_MODULE)
      const [alreadySent] = await marketing.listEmailMessages({ source_event_id: data.notification_key, status: "sent" }, { take: 1 })
      if (alreadySent) { await acknowledgeNotice(); return }
    }
    await sendTrackedEmail(container, {
        category: "order_shipped",
      ...(data.notification_key ? { idempotency_key: data.notification_key, source_event_id: data.notification_key } : {}),
      to: order.email,
      from: process.env.MUSE_EMAIL_FROM || "orders@musenz.com",
      channel: "email",
      content: {
        html,
        subject: itemsStillToCome.length
          ? "MUSE NZ: Part of your order has shipped ✈️"
          : "MUSE NZ: Your order has been shipped ✈️",
      },
    })
    await acknowledgeNotice()
    if (data.notification_key) logger.info(`BuckyDrop shipped notification accepted: ${data.notification_key}`)
  } catch (error) {
    logger.error(
      `Shipped email failed: ${
        error instanceof Error ? error.stack ?? error.message : String(error)
      }`
    )
    if (data.notification_key) throw error
  }
}

export const config: SubscriberConfig = {
  event: ["shipment.created", "buckydrop.tracking.ready"],
}
