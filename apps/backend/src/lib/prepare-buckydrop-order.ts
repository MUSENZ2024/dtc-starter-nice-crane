import type { MedusaContainer } from "@medusajs/framework/types"
import { ContainerRegistrationKeys, MedusaError } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { buildShopOrderPayload, buckyDropPhysicalItems, isBuckyDropShippingProtection, type OrderForBuckyDrop } from "./buckydrop-order"

// Shared read-only preparation for real submission and the admin preview.
// This function cannot create a BuckyDrop order or change a MUSE order.
export async function prepareBuckyDropOrder(
  container: MedusaContainer,
  orderId: string,
  opts: { logisticsServiceCode?: string } = {}
) {
  const query = container.resolve(ContainerRegistrationKeys.QUERY)
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const { data } = await query.graph({
    entity: "order",
    fields: [
      "id", "display_id", "status", "email", "currency_code", "shipping_address.*",
      "items.id", "items.title", "items.product_title", "items.product_id", "items.product_handle", "items.variant_id",
      "items.quantity", "items.detail.quantity", "items.unit_price", "items.thumbnail",
    ],
    filters: { id: orderId },
  })
  const order = data[0] as (OrderForBuckyDrop & { status?: string }) | undefined
  if (!order) throw new MedusaError(MedusaError.Types.NOT_FOUND, `Order ${orderId} not found`)
  if (order.status === "canceled") throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This order is canceled")
  // Replacement purchases are submitted independently by exchange ID.
  const { data: exchanges } = await query.graph({ entity: "order_exchange", filters: { order_id: orderId },
    fields: ["additional_items.item_id"] })
  const replacementIds = new Set(exchanges.flatMap(exchange => exchange.additional_items.flatMap(line => line ? [line.item_id] : [])))
  order.items = (order.items ?? []).filter(item => !replacementIds.has(item.id))
  const variantIds = [...new Set(buckyDropPhysicalItems(order).map((i) => i.variant_id).filter((v): v is string => !!v))]
  const maps = variantIds.length
    ? await svc.listBuckyDropVariantMaps({ variant_id: variantIds, active: true }, { take: variantIds.length })
    : []
  return {
    order,
    payload: buildShopOrderPayload(order, maps, opts),
    itemBindings: buckyDropPhysicalItems(order).map(item => ({ item_id: item.id,
      sku_code: maps.find(map => map.variant_id === item.variant_id)?.sku_code,
    })),
    excluded: (order.items ?? []).filter(isBuckyDropShippingProtection).map((i) => ({
      item_id: i.id, variant_id: i.variant_id, reason: "MUSE shipping protection is not a supplier purchase",
    })),
  }
}
