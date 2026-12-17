import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { createOrderFulfillmentWorkflow, createOrderShipmentWorkflow } from "@medusajs/medusa/core-flows"
import { BUCKYDROP_MODULE } from "../../modules/buckydrop"
import type BuckyDropModuleService from "../../modules/buckydrop/service"
import {
  MUSE_TRACKING_URL, matchParcelItems, observeParcelTracking, trackingReleaseReason,
  type BuckyTracking, type ParcelItem, type ParcelTrackingState,
} from "../../lib/buckydrop-tracking-policy"

type OrderDetail = {
  shopOrderInfo?: { partnerOrderNo?: string; shopOrderNo?: string }
  poOrderList?: { orderCode?: string }[]
  orderPackageList?: { packageInfo?: { packageCode?: string }; packageDetailList?: ParcelItem[] }[]
}
type Fulfillment = {
  id: string
  shipped_at?: string | null
  canceled_at?: string | null
  metadata?: Record<string, unknown> | null
  labels?: { tracking_number?: string }[]
  items?: { line_item_id?: string | null; quantity: unknown }[]
}
type Order = {
  id: string
  status: string
  items: { id: string; variant_id?: string | null }[]
  fulfillments?: Fulfillment[]
}
type TrackingState = { version: number; parcels: Record<string, ParcelTrackingState> }

// Observations and successfully created shipments are durable checkpoints. Do not
// compensate them when a later parcel fails; reruns reconcile native fulfillments.
export const syncBuckyDropTrackingStep = createStep(
  "sync-buckydrop-tracking",
  async ({ record_id }: { record_id: string }, { container }) => {
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const query = container.resolve("query")
    const logger = container.resolve("logger")
    const record = await svc.retrieveBuckyDropShopOrder(record_id)
    if (["failed", "cancelled", "submitting", "unknown"].includes(record.status)) return new StepResponse({ synced: 0 })
    const old = record.tracking as TrackingState | null
    if (old && (old.version !== 1 || !old.parcels)) {
      throw new Error("Existing BuckyDrop tracking data needs review before automatic synchronization")
    }
    const state: TrackingState = old ?? { version: 1, parcels: {} }
    const detail = await svc.client.call<OrderDetail>("/api/rest/v2/adapt/adaptation/order/detail", {
      partnerOrderNo: record.partner_order_no,
    })
    if (!detail || detail.shopOrderInfo?.partnerOrderNo !== record.partner_order_no) {
      throw new Error("BuckyDrop order reference could not be verified")
    }
    const orderCodes = (detail.poOrderList ?? []).flatMap(po => po.orderCode ? [po.orderCode] : [])
    let synced = 0
    for (const parcel of detail.orderPackageList ?? []) {
      const code = parcel.packageInfo?.packageCode
      if (!code || state.parcels[code]?.synced_at) continue
      try {
        const pkg = await svc.client.call<{ packageCode?: string; pkgNormalStatus?: number }>(
          "/api/rest/v2/adapt/adaptation/pkg/detail", { packageCode: code })
        // Never query logistics following inaccessible or mismatched parcel detail.
        if (pkg?.packageCode !== code) throw new Error("Parcel reference could not be verified")
        if (pkg.pkgNormalStatus === 5) continue
        const tracking = await svc.client.call<BuckyTracking>(
          "/api/rest/v2/adapt/adaptation/logistics/query-info", { packageCode: code })
        if (!tracking?.traceNo?.trim()) continue
        const observation = observeParcelTracking(state.parcels[code], tracking.traceNo)
        observation.reason = trackingReleaseReason(observation, tracking, pkg.pkgNormalStatus)
        state.parcels[code] = observation
        // Save first observation before doing anything to the Medusa fulfillment.
        await svc.updateBuckyDropShopOrders({ id: record.id, tracking: state })
        if (observation.reason !== "ready") continue

        const { data } = await query.graph({
          entity: "order",
          fields: ["id", "status", "items.id", "items.variant_id", "fulfillments.id",
            "fulfillments.shipped_at", "fulfillments.canceled_at", "fulfillments.metadata",
            "fulfillments.items.line_item_id", "fulfillments.items.quantity", "fulfillments.labels.tracking_number"],
          filters: { id: record.order_id },
        })
        const order = data[0] as Order | undefined
        if (!order || order.status === "canceled") throw new Error("Medusa order is missing or canceled")
        // Scope parcel matching to the purchase's own lines. An exchange can
        // repeat the original SKU, so matching across the full order is unsafe.
        const { data: exchanges } = await query.graph({ entity: "order_exchange",
          filters: { order_id: order.id },
          fields: ["id", "canceled_at", "additional_items.item_id", "additional_items.quantity"],
        })
        const exchange = record.exchange_id ? exchanges.find(e => e.id === record.exchange_id) : undefined
        if (record.exchange_id && (!exchange || exchange.canceled_at)) throw new Error("Exchange is missing or canceled")
        const exchangeLines = exchange?.additional_items ?? []
        const replacementIds = new Set(exchanges.flatMap(e => e.additional_items.flatMap(i => i ? [i.item_id] : [])))
        const purchaseItems = order.items.filter(item => record.exchange_id
          ? exchangeLines.some(line => line?.item_id === item.id)
          : !replacementIds.has(item.id))
        const maps = await svc.listBuckyDropVariantMaps({
          variant_id: purchaseItems.flatMap(item => item.variant_id ? [item.variant_id] : []), active: true,
        })
        const items = matchParcelItems(parcel.packageDetailList ?? [], orderCodes, purchaseItems, maps)
        if (record.exchange_id && items.some(item => item.quantity > Number(exchangeLines.find(line => line?.item_id === item.id)?.quantity))) {
          throw new Error("Parcel exceeds the exchange replacement quantity")
        }
        const active = (order.fulfillments ?? []).filter(f => !f.canceled_at)
        const sameItems = (f: Fulfillment) => f.items?.length === items.length && items.every(item =>
          f.items?.some(line => line.line_item_id === item.id && Number(line.quantity) === item.quantity))
        // A previous run may have shipped successfully before saving its checkpoint.
        const owned = active.filter(f => f.metadata?.buckydrop_package_code === code)
        if (owned.length > 1) throw new Error("Multiple fulfillments claim the same BuckyDrop parcel")
        let fulfillment = owned[0]
        const alreadyShipped = active.filter(f => f.shipped_at && sameItems(f) &&
          f.labels?.some(label => label.tracking_number === observation.tracking_number))
        if (!fulfillment && alreadyShipped.length === 1) fulfillment = alreadyShipped[0]
        if (fulfillment?.shipped_at) {
          if (!sameItems(fulfillment) || !fulfillment.labels?.some(l => l.tracking_number === observation.tracking_number)) {
            throw new Error("Existing shipped parcel conflicts with the tracking update")
          }
        } else {
          const candidates = active.filter(f => !f.shipped_at && sameItems(f) &&
            !f.metadata?.buckydrop_package_code && !f.labels?.some(l => l.tracking_number?.trim()))
          if (!fulfillment && candidates.length > 1) throw new Error("Ambiguous Medusa fulfillment; manual review required")
          fulfillment ??= candidates[0]
          if (fulfillment && !sameItems(fulfillment)) throw new Error("Parcel items conflict with the fulfillment")
          if (!fulfillment) {
            // Never split or reuse an existing fulfillment implicitly.
            if (active.some(f => (!f.shipped_at || !f.metadata?.buckydrop_package_code) &&
              f.items?.some(line => items.some(item => item.id === line.line_item_id)))) {
              throw new Error("Parcel overlaps an existing fulfillment; manual review required")
            }
            const { result } = await createOrderFulfillmentWorkflow(container).run({ input: {
              order_id: order.id, items, no_notification: true,
              metadata: { buckydrop_package_code: code },
            } })
            fulfillment = { id: result.id, metadata: result.metadata }
          }
          await createOrderShipmentWorkflow(container).run({ input: {
            order_id: order.id, fulfillment_id: fulfillment.id, items,
            labels: [{ tracking_number: observation.tracking_number, tracking_url: MUSE_TRACKING_URL, label_url: "#" }],
            no_notification: false, metadata: { ...fulfillment.metadata, buckydrop_package_code: code },
          } })
        }
        observation.fulfillment_id = fulfillment.id
        observation.synced_at = new Date().toISOString()
        observation.reason = "synced"
        await svc.updateBuckyDropShopOrders({ id: record.id, tracking: state })
        synced++
      } catch (error) {
        // Leave other parcels independent; never release tracking on an API failure.
        logger.warn(`[buckydrop] tracking sync held for ${record.order_id}/${code}: ${error instanceof Error ? error.message : "unknown error"}`)
      }
    }
    return new StepResponse({ synced })
  }
)
