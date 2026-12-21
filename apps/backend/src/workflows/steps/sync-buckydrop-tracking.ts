import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { createOrderFulfillmentWorkflow, createOrderShipmentWorkflow, cancelOrderFulfillmentWorkflow, updateFulfillmentWorkflow } from "@medusajs/medusa/core-flows"
import { BUCKYDROP_MODULE } from "../../modules/buckydrop"
import type BuckyDropModuleService from "../../modules/buckydrop/service"
import { isBuckyDropShippingProtection } from "../../lib/buckydrop-order"
import { MUSE_TRACKING_URL, observeParcelTracking, trackingReleaseReason, type BuckyTracking, type ParcelTrackingState } from "../../lib/buckydrop-tracking-policy"
import { allocateParcel, resolveParcelItems, quantity, type ItemBinding, type PurchaseOrder, type SupplierLine, type TrackingFulfillment, type TrackingItem } from "../../lib/buckydrop-tracking-matching"
import { trackingErrorMessage } from "../../lib/buckydrop-tracking-errors"

type OrderDetail = {
  shopOrderInfo?: { partnerOrderNo?: string; shopOrderNo?: string }
  poOrderList?: PurchaseOrder[]
  orderPackageList?: { packageInfo?: { packageCode?: string }; packageDetailList?: SupplierLine[] }[]
}
type Order = { id: string; display_id?: string | number | null; status: string; items: TrackingItem[]; fulfillments?: TrackingFulfillment[] }
export type SyncTrackingInput = { record_id: string; order_id?: string; defer_notifications?: boolean; notices_only?: boolean; acknowledge_notice?: { package_code: string; tracking_number: string } }
export type TrackingSyncState = {
  version: number; parcels: Record<string, ParcelTrackingState>; item_bindings?: ItemBinding[]
  last_checked_at?: string; last_error?: string | null
}

// Native core workflows own inventory/shipping changes. Durable checkpoints are
// intentionally retained on later failures so retries reconcile, never reship.
export const syncBuckyDropTrackingStep = createStep("sync-buckydrop-tracking", async (
  { record_id, defer_notifications, notices_only, acknowledge_notice }: SyncTrackingInput, { container }
) => {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve("query"), logger = container.resolve("logger")
  const record = await svc.retrieveBuckyDropShopOrder(record_id)
  const result = { synced: 0, waiting: 0, held: 0, failed: 0 }
  if (["failed", "cancelled", "submitting", "unknown"].includes(record.status)) return new StepResponse(result)
  const old = record.tracking as TrackingSyncState | null
  if (old && (old.version !== 1 || !old.parcels)) throw new Error("Unsupported tracking state; manual review required")
  const state: TrackingSyncState = old ?? { version: 1, parcels: {} }
  state.last_checked_at = new Date().toISOString()
  state.last_error = null
  const save = () => svc.updateBuckyDropShopOrders({ id: record.id, tracking: state })
  const queueNotice = async (code: string, observation: ParcelTrackingState) => {
    const retry = observation.notification_state === "queued" && Date.now() - Date.parse(observation.notification_queued_at ?? "1970-01-01") >= 600000
    if (defer_notifications || (observation.notification_state !== "pending" && !retry) || !observation.synced_at || !observation.carrier_scan_verified_at || !observation.fulfillment_ids?.length) return
    await container.resolve("event_bus").emit({ name: "buckydrop.tracking.ready", data: {
      id: observation.fulfillment_ids[observation.fulfillment_ids.length - 1],
      buckydrop_fulfillment_ids: observation.fulfillment_ids,
      buckydrop_record_id: record.id, buckydrop_order_id: record.order_id, buckydrop_package_code: code,
      tracking_number: observation.tracking_number,
      notification_key: `buckydrop-tracking:${record.id}:${code}:${observation.tracking_number}`,
    } })
    logger.info(`[buckydrop] notification queued ${record.partner_order_no}/${code}`)
    observation.notification_state = "queued"
    observation.notification_queued_at = new Date().toISOString()
    observation.reason = "synced"
    observation.last_error = undefined
    await save()
  }
  if (acknowledge_notice) {
    const p = state.parcels[acknowledge_notice.package_code]
    if (!p?.synced_at || !p.carrier_scan_verified_at || p.tracking_number !== acknowledge_notice.tracking_number) throw new Error("Tracking notification acknowledgement does not match a verified shipment")
    p.notification_state = "accepted"
    p.notification_accepted_at = new Date().toISOString()
    await save()
    return new StepResponse(result)
  }
  if (notices_only) {
    for (const [code, observation] of Object.entries(state.parcels)) await queueNotice(code, observation)
    return new StepResponse(result)
  }
  try {
    const detail = await svc.client.call<OrderDetail>("/api/rest/v2/adapt/adaptation/order/detail", { partnerOrderNo: record.partner_order_no })
    if (detail?.shopOrderInfo?.partnerOrderNo !== record.partner_order_no) throw new Error("BuckyDrop partner order identity mismatch")
    if (!detail.orderPackageList?.length) result.waiting++
    let order: Order | undefined
    let purchaseItems: TrackingItem[] = []
    let maps: { variant_id: string; sku_code: string }[] = []
    for (const parcel of detail.orderPackageList ?? []) {
      const code = parcel.packageInfo?.packageCode
      if (!code) continue
      let observation = state.parcels[code]
      try {
        if (observation?.synced_at) { await queueNotice(code, observation); continue }
        const pkg = await svc.client.call<{ packageCode?: string; pkgNormalStatus?: number }>("/api/rest/v2/adapt/adaptation/pkg/detail", { packageCode: code })
        if (pkg?.packageCode !== code) throw new Error("BuckyDrop parcel identity mismatch")
        if (pkg.pkgNormalStatus === 5) { result.waiting++; continue }
        const tracking = await svc.client.call<BuckyTracking>("/api/rest/v2/adapt/adaptation/logistics/query-info", { packageCode: code })
        if (!tracking?.traceNo?.trim()) { result.waiting++; continue }
        observation = observeParcelTracking(observation, tracking.traceNo)
        observation.last_checked_at = new Date().toISOString()
        observation.last_error = undefined
        observation.reason = trackingReleaseReason(observation, tracking, pkg.pkgNormalStatus)
        state.parcels[code] = observation
        await save()
        if (observation.reason !== "ready") { result.waiting++; continue }
        observation.carrier_scan_verified_at = new Date().toISOString()
        if (!order) {
          const { data } = await query.graph({ entity: "order", filters: { id: record.order_id }, fields: [
            "id", "display_id", "status", "items.id", "items.title", "items.product_title", "items.product_id", "items.product_handle",
            "items.variant_title", "items.variant_id", "items.quantity", "items.detail.quantity",
            "fulfillments.id", "fulfillments.shipped_at", "fulfillments.canceled_at", "fulfillments.metadata",
            "fulfillments.provider_id", "fulfillments.location_id", "fulfillments.shipping_option_id",
            "fulfillments.items.line_item_id", "fulfillments.items.quantity", "fulfillments.labels.id",
            "fulfillments.labels.tracking_number", "fulfillments.labels.tracking_url", "fulfillments.labels.label_url",
          ] })
          order = data[0] as Order | undefined
          if (!order || order.status === "canceled") throw new Error("Medusa order is missing or canceled")
          const { data: exchanges } = await query.graph({ entity: "order_exchange", filters: { order_id: order.id },
            fields: ["id", "canceled_at", "additional_items.item_id", "additional_items.quantity"] })
          const exchange = record.exchange_id ? exchanges.find(e => e.id === record.exchange_id) : undefined
          if (record.exchange_id && (!exchange || exchange.canceled_at)) throw new Error("Exchange is missing or canceled")
          const replacements = new Set(exchanges.flatMap(e => (e.additional_items ?? []).flatMap(i => i ? [i.item_id] : [])))
          purchaseItems = order.items.filter(item => !isBuckyDropShippingProtection(item as Parameters<typeof isBuckyDropShippingProtection>[0]) &&
            quantity(item.detail?.quantity ?? item.quantity) > 0 && (record.exchange_id
              ? exchange?.additional_items?.some(line => line?.item_id === item.id) : !replacements.has(item.id)))
          if (record.exchange_id) purchaseItems = purchaseItems.map(item => ({ ...item, detail: {
            quantity: exchange?.additional_items?.find(line => line?.item_id === item.id)?.quantity,
          } }))
          const ids = [...new Set(purchaseItems.flatMap(i => i.variant_id ? [i.variant_id] : []))]
          maps = ids.length ? await svc.listBuckyDropVariantMaps({ variant_id: ids, active: true }, { take: ids.length }) : []
        }
        const matched = resolveParcelItems(parcel.packageDetailList ?? [], detail.poOrderList ?? [], purchaseItems, maps,
          state.item_bindings, record.submission_payload as Parameters<typeof resolveParcelItems>[5])
        const bindingMap = new Map((state.item_bindings ?? []).map(b => [b.source, b]))
        for (const b of matched.bindings) bindingMap.set(b.source, b)
        state.item_bindings = [...bindingMap.values()]
        await save()
        const plan = allocateParcel(matched.items, order.fulfillments ?? [], observation.tracking_number, code, purchaseItems)
        const selected: { fulfillment: TrackingFulfillment; items: typeof matched.items }[] = []
        const create = async (items: typeof matched.items, original?: TrackingFulfillment, forParcel = true) => {
          const metadata = { ...original?.metadata, buckydrop_split_from: original?.id, ...(forParcel ? { buckydrop_package_code: code } : {}) }
          if (!forParcel) delete metadata.buckydrop_package_code
          const { result: created } = await createOrderFulfillmentWorkflow(container).run({ input: {
            order_id: order!.id, items, no_notification: true, metadata,
            ...(original?.location_id ? { location_id: original.location_id } : {}),
            ...(original?.shipping_option_id ? { shipping_option_id: original.shipping_option_id } : {}),
          } })
          const f = { ...created, items: items.map(i => ({ line_item_id: i.id, quantity: i.quantity })) } as TrackingFulfillment
          order!.fulfillments ??= []
          order!.fulfillments.push(f)
          return f
        }
        for (const allocation of plan.allocations) {
          let f = allocation.fulfillment
          if (allocation.remainder.length) {
            await cancelOrderFulfillmentWorkflow(container).run({ input: { order_id: order.id, fulfillment_id: f.id, no_notification: true } })
            f.canceled_at = new Date().toISOString()
            // Recreate the unshipped balance first; it receives no tracking or email.
            await create(allocation.remainder, f, false)
            f = await create(allocation.items, f)
          }
          selected.push({ fulfillment: f, items: allocation.items })
        }
        if (plan.create.length) selected.push({ fulfillment: await create(plan.create), items: plan.create })
        const needsNotice = selected.some(s => !s.fulfillment.shipped_at || !s.fulfillment.labels?.some(l => l.tracking_number === observation.tracking_number))
        observation.fulfillment_ids = selected.map(s => s.fulfillment.id)
        observation.fulfillment_id = observation.fulfillment_ids[0]
        if (needsNotice || observation.notification_state === "pending") observation.notification_state = "pending"
        else observation.notification_state = "not_needed"
        await save()
        for (const selectedFulfillment of selected) {
          const f = selectedFulfillment.fulfillment
          const label = { tracking_number: observation.tracking_number, tracking_url: MUSE_TRACKING_URL, label_url: "#" }
          const hadNumber = f.labels?.some(l => l.tracking_number === observation.tracking_number)
          if (f.shipped_at && hadNumber) continue
          await updateFulfillmentWorkflow(container).run({ input: { id: f.id,
            metadata: { ...f.metadata, buckydrop_package_code: code },
            ...(f.shipped_at ? { labels: [...(f.labels ?? []).flatMap(l => l.id ? [{ id: l.id }] : []), label] } : {}),
          } })
          if (!f.shipped_at) await createOrderShipmentWorkflow(container).run({ input: {
            order_id: order.id, fulfillment_id: f.id, items: selectedFulfillment.items,
            labels: [label], no_notification: true,
          } })
          f.shipped_at ??= new Date().toISOString()
          f.labels = [...(f.labels ?? []), ...(hadNumber ? [] : [label])]
          f.metadata = { ...f.metadata, buckydrop_package_code: code }
        }
        observation.synced_at = new Date().toISOString()
        observation.reason = "synced"
        observation.last_error = undefined
        await save()
        await queueNotice(code, observation)
        logger.info(`[buckydrop] tracking synced ${record.partner_order_no}/${code}; fulfillments=${observation.fulfillment_ids.length}; delay_hours=${Math.floor((Date.now() - Date.parse(observation.first_seen_at)) / 3600000)}; carrier_scan=verified`)
        result.synced++
      } catch (error) {
        const message = trackingErrorMessage(error)
        if (observation) { observation.last_error = message; observation.reason = "held"; observation.last_checked_at = new Date().toISOString() }
        state.last_error = message
        await save()
        result.held++
        // Refresh canonical fulfillment state on retry after any partial core operation.
        order = undefined
        logger.warn(`[buckydrop] tracking held ${record.partner_order_no}/${code}: ${message}`)
      }
    }
  } catch (error) {
    state.last_error = trackingErrorMessage(error)
    result.failed++
    logger.warn(`[buckydrop] tracking failed ${record.partner_order_no}: ${state.last_error}`)
  }
  await save()
  return new StepResponse(result)
})
