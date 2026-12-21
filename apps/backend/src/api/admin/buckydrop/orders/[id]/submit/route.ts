import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BUCKYDROP_MODULE } from "../../../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../../../modules/buckydrop/service"
import { partnerOrderNoFor } from "../../../../../../lib/buckydrop-order"
import { prepareBuckyDropOrder } from "../../../../../../lib/prepare-buckydrop-order"

// POST /admin/buckydrop/orders/:id/submit  — manual, admin-triggered submit of a MUSE order to BuckyDrop.
// Idempotent: one BuckyDrop shop order per MUSE order. Automatic submission is deliberately NOT wired yet.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const orderId = req.params.id
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)

  const [existing] = await svc.listBuckyDropShopOrders({ order_id: orderId, exchange_id: null })
  if (existing && existing.status !== "failed") {
    return res.status(409).json({ message: "Order already submitted to BuckyDrop", record: existing })
  }

  const { order, payload, itemBindings } = await prepareBuckyDropOrder(req.scope, orderId, {
    logisticsServiceCode: (req.body as { logisticsServiceCode?: string } | undefined)?.logisticsServiceCode,
  })

  if ((req.body as { dryRun?: boolean } | undefined)?.dryRun) {
    return res.json({ dryRun: true, payload })
  }

  const partnerOrderNo = partnerOrderNoFor(order)
  const result = await svc.createShopOrder(payload)
  const shopOrderNo = (result.data as { shopOrderNo?: string } | undefined)?.shopOrderNo ?? null
  const fields = {
    order_id: orderId,
    partner_order_no: partnerOrderNo,
    submission_payload: { ...payload, muse_item_bindings: itemBindings },
    shop_order_no: shopOrderNo,
    status: result.success ? "submitted" : "failed",
    fail_reason: result.success ? null : `${result.code} ${result.info ?? ""}`.trim(),
  }
  const record = existing
    ? await svc.updateBuckyDropShopOrders({ id: existing.id, ...fields })
    : await svc.createBuckyDropShopOrders(fields)

  return res.status(result.success ? 200 : 502).json({ success: result.success, code: result.code, info: result.info, record })
}
