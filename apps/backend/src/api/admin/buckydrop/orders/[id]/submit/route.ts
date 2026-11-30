import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../../../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../../../modules/buckydrop/service"
import { buildShopOrderPayload, partnerOrderNoFor, type OrderForBuckyDrop } from "../../../../../../lib/buckydrop-order"

// POST /admin/buckydrop/orders/:id/submit  — manual, admin-triggered submit of a MUSE order to BuckyDrop.
// Idempotent: one BuckyDrop shop order per MUSE order. Automatic submission is deliberately NOT wired yet.
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const orderId = req.params.id
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)

  const [existing] = await svc.listBuckyDropShopOrders({ order_id: orderId })
  if (existing && existing.status !== "failed") {
    return res.status(409).json({ message: "Order already submitted to BuckyDrop", record: existing })
  }

  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "status", "email", "currency_code",
      "shipping_address.*",
      "items.id", "items.title", "items.product_title", "items.variant_id",
      "items.quantity", "items.detail.quantity", "items.unit_price", "items.thumbnail",
    ],
    filters: { id: orderId },
  })
  const order = data[0] as OrderForBuckyDrop | undefined
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order ${orderId} not found`)

  if ((order as { status?: string }).status === "canceled") {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order is canceled")
  }

  const variantIds = (order.items ?? []).map((i) => i.variant_id).filter((v): v is string => !!v)
  const maps = await svc.listBuckyDropVariantMaps({ variant_id: variantIds, active: true })
  const payload = buildShopOrderPayload(order, maps as any, {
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
    shop_order_no: shopOrderNo,
    status: result.success ? "submitted" : "failed",
    fail_reason: result.success ? null : `${result.code} ${result.info ?? ""}`.trim(),
  }
  const record = existing
    ? await svc.updateBuckyDropShopOrders({ id: existing.id, ...fields })
    : await svc.createBuckyDropShopOrders(fields)

  return res.status(result.success ? 200 : 502).json({ success: result.success, code: result.code, info: result.info, record })
}
