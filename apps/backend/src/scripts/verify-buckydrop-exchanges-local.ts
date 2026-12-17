import assert from "node:assert/strict"
import type { ExecArgs, IOrderModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { previewBuckyDropExchange } from "../lib/buckydrop-exchange"
import { prepareBuckyDropOrder } from "../lib/prepare-buckydrop-order"

// Synthetic data only. Never run this verifier against a store database.
export default async function verify({ container }: ExecArgs) {
  const url = new URL(process.env.DATABASE_URL || "")
  assert(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/muse_exchange_test", "Use the disposable muse_exchange_test database on localhost")
  const orders: IOrderModuleService = container.resolve(Modules.ORDER)
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const order = await orders.createOrders({ currency_code: "nzd", email: "exchange-test@example.invalid",
    shipping_address: { first_name: "Local", last_name: "Test", address_1: "1 Test Street", city: "Auckland", country_code: "nz", phone: "021000000" },
    items: [{ title: "Original Black / EU40", variant_id: "test-original-v", unit_price: 100, quantity: 1 },
      { title: "Replacement Blue / EU41", variant_id: "test-replacement-v", unit_price: 100, quantity: 1 }],
  })
  const item = order.items!.find(item => item!.variant_id === "test-replacement-v")!
  const exchangeItems = [{ id: `oexcitem_local_${order.id}`, item_id: item.id, quantity: 1 }]
  const exchange = await orders.createOrderExchanges({ order_id: order.id,
    additional_items: exchangeItems,
  })
  const change = await orders.createOrderChange({ order_id: order.id, exchange_id: exchange.id, change_type: "exchange" })
  await orders.updateOrderChanges({ id: change.id, status: "confirmed", confirmed_at: new Date() })
  const existingMaps = await svc.listBuckyDropVariantMaps({ variant_id: ["test-original-v", "test-replacement-v"] })
  if (!existingMaps.length) await svc.createBuckyDropVariantMaps([
    { variant_id: "test-original-v", platform: "TB", spu_code: "spu", sku_code: "black40", cost_cny: 60, active: true },
    { variant_id: "test-replacement-v", platform: "TB", spu_code: "spu", sku_code: "blue41", supplier_attribute: "Blue / EU41", cost_cny: 65, active: true },
  ])
  const preview = await previewBuckyDropExchange(container, order.id, exchange.id)
  assert.deepEqual((preview.payload.productList as { skuCode: string }[]).map(line => line.skuCode), ["blue41"])
  const original = await prepareBuckyDropOrder(container, order.id)
  assert.deepEqual((original.payload.productList as { skuCode: string }[]).map(line => line.skuCode), ["black40"])
  await svc.createBuckyDropShopOrders({ order_id: order.id, partner_order_no: `LOCAL-${order.id}`, status: "submitted" })
  await svc.createBuckyDropShopOrders({ order_id: order.id, exchange_id: exchange.id, partner_order_no: String(preview.payload.partnerOrderNo), status: "submitted", submission_payload: preview.payload })
  const originals = await svc.listBuckyDropShopOrders({ order_id: order.id, exchange_id: null })
  assert.equal(originals.length, 1)
  const duplicates = await Promise.allSettled([svc.createBuckyDropShopOrders({ order_id: order.id, exchange_id: exchange.id, partner_order_no: "LOCAL-DUPLICATE", status: "submitting" })])
  assert.equal(duplicates[0].status, "rejected")
  const query = container.resolve("query")
  const { data } = await query.graph({ entity: "order_exchange", filters: { order_id: order.id }, fields: ["id", "display_id", "canceled_at", "created_at", "additional_items.item_id", "additional_items.quantity", "additional_items.item.title", "additional_items.item.variant_title", "additional_items.item.product_title"] })
  assert.equal(data[0].additional_items[0]?.item?.title, "Replacement Blue / EU41")
  console.log("PASS: real Medusa exchange queries, supplier mapping, original/replacement isolation, nullable original lookup, and database duplicate protection. No external supplier calls.")
}
