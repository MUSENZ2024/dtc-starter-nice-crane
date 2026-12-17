import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BUCKYDROP_MODULE } from "../../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../../modules/buckydrop/service"

// GET /admin/buckydrop/orders/:id — BuckyDrop status for a MUSE order.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const [record] = await svc.listBuckyDropShopOrders({ order_id: req.params.id, exchange_id: null })
  res.json({ record: record ?? null })
}
