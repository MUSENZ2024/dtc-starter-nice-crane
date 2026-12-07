import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { prepareBuckyDropOrder } from "../../../../../../lib/prepare-buckydrop-order"

// Read-only supplier-line preview; omits customer contact and address data.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const { order, payload, excluded } = await prepareBuckyDropOrder(req.scope, req.params.id)
  res.json({
    ready: true,
    order_id: order.id,
    display_id: order.display_id,
    excluded,
    product_list: payload.productList,
    order_remark: payload.orderRemark ?? null,
  })
}
