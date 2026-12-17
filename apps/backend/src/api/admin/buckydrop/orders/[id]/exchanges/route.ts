import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { BUCKYDROP_MODULE } from "../../../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../../../modules/buckydrop/service"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve("query")
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const { data: exchanges } = await query.graph({ entity: "order_exchange", filters: { order_id: req.params.id },
    fields: ["id", "display_id", "canceled_at", "created_at", "additional_items.item_id", "additional_items.quantity", "additional_items.item.title", "additional_items.item.variant_title", "additional_items.item.product_title"] })
  const records = await svc.listBuckyDropShopOrders({ order_id: req.params.id }, { take: 1000 })
  const flows = await svc.listBuckyDropExchangeEmailFlows({ order_id: req.params.id }, { take: 1000 })
  const deliveries = await svc.listBuckyDropExchangeEmailDeliveries({ order_id: req.params.id }, { take: 1000 })
  res.json({ exchanges: exchanges.map(exchange => ({ ...exchange,
    email_flow: flows.find(flow => flow.exchange_id === exchange.id) ?? null,
    email_deliveries: deliveries.filter(delivery => delivery.exchange_id === exchange.id),
    record: records.find(record => record.exchange_id === exchange.id) ?? null,
  })) })
}
