import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { timingSafeEqual } from "crypto"
import { BUCKYDROP_MODULE } from "../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../modules/buckydrop/service"
import { buckyDropSign } from "../../../modules/buckydrop/client"

type Envelope = { notifyType?: string; notifyBody?: { event?: string; data?: Record<string, any> } }

const safeEq = (a: string, b: string) => {
  const x = Buffer.from(a)
  const y = Buffer.from(b)
  return x.length === y.length && timingSafeEqual(x, y)
}

// BuckyDrop callback URL: POST https://<backend>/webhooks/buckydrop
// Signed like API calls: sign = MD5(appCode + rawBody + timestamp + appSecret), all in the query string.
// Must answer HTTP 200 or BuckyDrop retries, so handlers are idempotent.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const { appCode, appSecret } = svc.credentials
  const q = req.query as Record<string, string | undefined>
  const raw = (req as MedusaRequest & { rawBody?: Buffer }).rawBody?.toString("utf8")

  if (!appSecret || !raw || q.appCode !== appCode || !q.timestamp || !q.sign) {
    return res.status(401).json({ ok: false })
  }
  if (Math.abs(Date.now() - Number(q.timestamp)) > 5 * 60 * 1000) {
    return res.status(401).json({ ok: false, reason: "stale" })
  }
  if (!safeEq(buckyDropSign(appCode, raw, q.timestamp, appSecret), q.sign)) {
    return res.status(401).json({ ok: false })
  }

  const body = JSON.parse(raw) as Envelope
  const event = body.notifyBody?.event
  const d = body.notifyBody?.data ?? {}
  const logger = req.scope.resolve("logger")

  // Find our record by partner order number (MUSE-xxxx).
  const partnerNo: string | undefined =
    d.partnerOrderNo ?? d.thirdOrderNo ?? d.partnerOrderNoList?.[0]
  if (!partnerNo) {
    logger.info(`[buckydrop] notify ${body.notifyType}/${event} without partner order no; ignored`)
    return res.status(200).json({ ok: true })
  }
  const [rec] = await svc.listBuckyDropShopOrders({ partner_order_no: partnerNo })
  if (!rec) {
    logger.warn(`[buckydrop] notify ${body.notifyType}/${event} for unknown ${partnerNo}`)
    return res.status(200).json({ ok: true })
  }

  const patch: Record<string, unknown> = { id: rec.id, last_event: `${body.notifyType}:${event}` }
  switch (body.notifyType) {
    case "10": // order created / failed / updated
      patch.platform_order_codes = d.orderInfoList ?? rec.platform_order_codes
      patch.platform_order_status = d.orderInfoList?.[0]?.orderStatus ?? rec.platform_order_status
      if (event === "order.failed") {
        patch.status = "failed"
        patch.fail_reason = `${d.failedInfo?.failCode ?? ""} ${d.failedInfo?.failMessage ?? ""}`.trim()
      } else if (["submitted", "submitting", "unknown"].includes(rec.status)) {
        patch.status = "created"
      }
      break
    case "16": // delivery order (parcel) status
      patch.package_codes = Array.from(new Set([...((rec.package_codes as unknown as string[] | null) ?? []), d.packageCode]))
      if (d.status === 3 || d.status === 4) patch.status = "shipped"
      break
    case "18": // shop order fulfilment
      patch.fulfillment_status = d.fulfillmentStatus
      patch.status = d.fulfillmentStatus === 4 ? "cancelled" : "shipped"
      if (d.fulfillmentStatus === 4) patch.fail_reason = d.cancelReason ?? null
      break
    default:
      // Other notify types (quality inspection, logistics result, etc.) just record the last event for now.
      break
  }
  await svc.updateBuckyDropShopOrders(patch as any)
  return res.status(200).json({ ok: true })
}
