import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { render } from "@react-email/render"
import { createElement } from "react"
import { BUCKYDROP_MODULE } from "../../modules/buckydrop"
import type BuckyDropModuleService from "../../modules/buckydrop/service"
import { loadExchangeEmailData, buildExchangeEmailProps } from "../../lib/exchange-email-data"
import { exchangeEmailKey, EXCHANGE_PREPARING_DELAY_MS, buckyDropReplacementArrivedNz } from "../../lib/exchange-email-policy"
import { sendTrackedEmail } from "../../lib/send-tracked-email"
import ExchangeEmailTemplate, { EXCHANGE_EMAIL_COPY, type ExchangeEmailStage } from "../../emails/ExchangeEmailTemplate"
import type { BuckyTracking, ParcelTrackingState } from "../../lib/buckydrop-tracking-policy"

export type ProcessExchangeEmailsInput = { exchange_id: string; enroll?: boolean }
type Fulfillment = { id: string; canceled_at?: string | null; shipped_at?: string | null;
  items?: { line_item_id?: string | null; quantity: unknown }[] }

// Claims and provider submissions are durable. A compensation must never remove
// them: event retries and concurrent cron ticks must not resend accepted mail.
export const processExchangeEmailsStep = createStep("process-exchange-emails", async (input: ProcessExchangeEmailsInput, { container }) => {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const query = container.resolve("query")
  const logger = container.resolve("logger")
  const data = await loadExchangeEmailData(container, input.exchange_id)
  if (!data) return new StepResponse({ processed: false })
  const { exchange, order } = data
  let [flow] = await svc.listBuckyDropExchangeEmailFlows({ exchange_id: exchange.id })
  if (!flow && input.enroll && !exchange.canceled_at && order.status !== "canceled") {
    const { data: changes } = await query.graph({ entity: "order_change", filters: { exchange_id: exchange.id, order_id: order.id },
      fields: ["id", "status", "confirmed_at", "canceled_at", "change_type"] })
    const change = changes.find(change => change.change_type === "exchange" && change.status === "confirmed" && change.confirmed_at && !change.canceled_at)
    if (!change) return new StepResponse({ processed: false })
    const confirmedAt = new Date(change.confirmed_at!)
    flow = await svc.createBuckyDropExchangeEmailFlows({ exchange_id: exchange.id, order_id: order.id,
      confirmed_at: confirmedAt, preparing_due_at: new Date(confirmedAt.getTime() + EXCHANGE_PREPARING_DELAY_MS), status: "active" })
  }
  if (!flow || flow.status !== "active") return new StepResponse({ processed: false })
  if (exchange.canceled_at || order.status === "canceled") {
    await svc.updateBuckyDropExchangeEmailFlows({ id: flow.id, status: "canceled" })
    return new StepResponse({ processed: false })
  }
  if (!order.email) { logger.warn(`[exchange-email] ${exchange.id} has no email`); return new StepResponse({ processed: false }) }

  const send = async (stage: ExchangeEmailStage, packageCode?: string, quantities?: Map<string, number>, trackingNumber?: string) => {
    const key = exchangeEmailKey(exchange.id, stage, packageCode)
    const [existing] = await svc.listBuckyDropExchangeEmailDeliveries({ dedupe_key: key })
    if (existing) {
      if (["sent", "skipped"].includes(existing.status)) return true
      // Recover acceptance after a process crash, but never blindly resend an
      // ambiguous provider attempt. Failed attempts remain visible for review.
      const { data: notifications } = await query.graph({ entity: "notification", filters: { idempotency_key: key }, fields: ["id", "status"] })
      if (notifications.some(notification => notification.status === "success")) {
        await svc.updateBuckyDropExchangeEmailDeliveries({ id: existing.id, status: "sent", sent_at: new Date(), error: null })
        return true
      }
      logger.warn(`[exchange-email] ${key} held (${existing.status}); review notification before resending`)
      return false
    }
    const props = await buildExchangeEmailProps(container, exchange, order, stage, quantities, trackingNumber)
    const html = await render(createElement(ExchangeEmailTemplate, props))
    const claim = await svc.createBuckyDropExchangeEmailDeliveries({ dedupe_key: key, exchange_id: exchange.id, order_id: order.id,
      stage, package_code: packageCode ?? null, status: "sending" })
    try {
      await sendTrackedEmail(container, { to: order.email!, from: process.env.MUSE_EMAIL_FROM || "orders@musenz.com", channel: "email",
        category: `exchange_${stage}`, source_event_id: key, idempotency_key: key,
        content: { subject: EXCHANGE_EMAIL_COPY[stage].subject, html } })
      await svc.updateBuckyDropExchangeEmailDeliveries({ id: claim.id, status: "sent", sent_at: new Date(), error: null })
      return true
    } catch (error) {
      await svc.updateBuckyDropExchangeEmailDeliveries({ id: claim.id, status: "failed", error: (error instanceof Error ? error.message : Array.isArray(error) ? error.map(entry => entry.error?.message ?? entry.message ?? String(entry)).join("; ") : String(error)).slice(0, 500) })
      logger.error(`[exchange-email] ${key} failed; held for review`)
      return false
    }
  }
  if (!await send("confirmed")) return new StepResponse({ processed: false })
  const [record] = await svc.listBuckyDropShopOrders({ exchange_id: exchange.id })
  const parcels = (record?.tracking as { parcels?: Record<string, ParcelTrackingState> } | null)?.parcels ?? {}
  const shippedParcels = Object.entries(parcels).filter(([, parcel]) => parcel.synced_at && parcel.fulfillment_id && parcel.tracking_number)
  if (!shippedParcels.length && Date.now() >= new Date(flow.preparing_due_at).getTime()) {
    await send("preparing")
  } else if (shippedParcels.length) {
    const key = exchangeEmailKey(exchange.id, "preparing")
    const [preparing] = await svc.listBuckyDropExchangeEmailDeliveries({ dedupe_key: key })
    if (!preparing) await svc.createBuckyDropExchangeEmailDeliveries({ dedupe_key: key, exchange_id: exchange.id, order_id: order.id,
      stage: "preparing", status: "skipped", error: "Replacement already shipped; suppress stale preparing update" })
  }
  let allArrived = shippedParcels.length > 0
  const shippedQuantities = new Map<string, number>()
  for (const [packageCode, parcel] of shippedParcels) {
    const { data: fulfillments } = await query.graph({ entity: "fulfillment", filters: { id: parcel.fulfillment_id! },
      fields: ["id", "canceled_at", "shipped_at", "items.line_item_id", "items.quantity"] })
    const fulfillment = fulfillments[0] as Fulfillment | undefined
    if (!fulfillment?.shipped_at || fulfillment.canceled_at) { allArrived = false; continue }
    const quantities = new Map((fulfillment.items ?? []).flatMap(line => line.line_item_id ? [[line.line_item_id, Number(line.quantity)] as [string, number]] : []))
    if (!quantities.size || [...quantities].some(([id, quantity]) => !exchange.additional_items.some(line => line.item_id === id && quantity <= Number(line.quantity)))) {
      throw new Error("Exchange shipment email contains unrelated or excess items")
    }
    for (const [id, quantity] of quantities) shippedQuantities.set(id, (shippedQuantities.get(id) ?? 0) + quantity)
    if (!await send("shipped", packageCode, quantities, parcel.tracking_number)) { allArrived = false; continue }
    const arrivalKey = exchangeEmailKey(exchange.id, "arrived_nz", packageCode)
    const [arrival] = await svc.listBuckyDropExchangeEmailDeliveries({ dedupe_key: arrivalKey })
    if (arrival?.status === "sent") continue
    if (order.shipping_address?.country_code?.toLowerCase() !== "nz") continue
    try {
      const tracking = await svc.client.call<BuckyTracking>("/api/rest/v2/adapt/adaptation/logistics/query-info", { packageCode })
      if (tracking.traceNo?.trim() !== parcel.tracking_number.trim() || !buckyDropReplacementArrivedNz(tracking, "nz")) { allArrived = false; continue }
      if (!await send("arrived_nz", packageCode, quantities, parcel.tracking_number)) allArrived = false
    } catch (error) {
      allArrived = false
      logger.warn(`[exchange-email] ${exchange.id}/${packageCode} arrival lookup held: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (allArrived && exchange.additional_items.every(line => (shippedQuantities.get(line.item_id) ?? 0) >= Number(line.quantity))) {
    await svc.updateBuckyDropExchangeEmailFlows({ id: flow.id, status: "completed" })
  }
  return new StepResponse({ processed: true })
})
