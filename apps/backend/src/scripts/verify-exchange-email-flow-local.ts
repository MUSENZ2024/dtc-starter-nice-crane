import assert from "node:assert/strict"
import type { ExecArgs, IOrderModuleService, INotificationModuleService } from "@medusajs/framework/types"
import { Modules } from "@medusajs/framework/utils"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { processExchangeEmailsWorkflow } from "../workflows/process-exchange-emails"

// All recipients, parcels and provider responses are synthetic. Both outbound
// providers are stubbed before processing; this script never sends an email.
export default async function verify({ container }: ExecArgs) {
  const url = new URL(process.env.DATABASE_URL || "")
  assert(["localhost", "127.0.0.1"].includes(url.hostname) && url.pathname === "/muse_exchange_test", "Use disposable localhost muse_exchange_test database")
  const orders: IOrderModuleService = container.resolve(Modules.ORDER)
  const notification: INotificationModuleService = container.resolve(Modules.NOTIFICATION)
  const svc: BuckyDropModuleService = container.resolve("buckydrop")
  const sent: { subject: string; html?: string }[] = []
  notification.createNotifications = (async (input: { content: { subject: string; html?: string } }) => {
    sent.push(input.content); return { id: `local_notification_${sent.length}` }
  }) as typeof notification.createNotifications
  const order = await orders.createOrders({ email: "local-exchange@example.invalid", currency_code: "nzd",
    shipping_address: { first_name: "Alex", last_name: "Example", address_1: "1 Test Street", city: "Auckland", country_code: "nz" },
    items: [{ title: "Original Black Shoe", product_title: "Original Black Shoe", variant_title: "Black / EU40", unit_price: 150, quantity: 1 },
      { title: "Replacement Blue Shoe", product_title: "Replacement Blue Shoe", variant_title: "Blue / EU41", unit_price: 150, quantity: 1 }] })
  const item = order.items!.find(item => item!.title === "Replacement Blue Shoe")!
  const exchangeItems = [{ id: `oexcitem_email_${order.id}`, item_id: item.id, quantity: 1 }]
  const exchange = await orders.createOrderExchanges({ order_id: order.id, additional_items: exchangeItems })
  const change = await orders.createOrderChange({ order_id: order.id, exchange_id: exchange.id, change_type: "exchange" })
  await orders.updateOrderChanges({ id: change.id, status: "confirmed", confirmed_at: new Date() })
  const run = (enroll = false) => processExchangeEmailsWorkflow(container).run({ input: { exchange_id: exchange.id, enroll } })
  await run(true); await run(true)
  assert.equal(sent.length, 1); assert.match(sent[0].subject, /exchange is confirmed/)
  assert.match(sent[0].html!, /Replacement Blue Shoe/); assert.doesNotMatch(sent[0].html!, /Original Black Shoe|return received/i)
  const [flow] = await svc.listBuckyDropExchangeEmailFlows({ exchange_id: exchange.id })
  assert.equal(new Date(flow.preparing_due_at).getTime() - new Date(flow.confirmed_at).getTime(), 86400000)
  await svc.updateBuckyDropExchangeEmailFlows({ id: flow.id, preparing_due_at: new Date(Date.now() - 1) })
  await run(); assert.equal(sent.length, 2); assert.match(sent[1].subject, /being prepared/)
  const fulfillmentId = `local_fulfillment_${order.id}`
  const query = container.resolve("query")
  const graph = query.graph.bind(query)
  query.graph = (async (input: { entity: string; filters?: { id?: string } }) => input.entity === "fulfillment" && input.filters?.id === fulfillmentId
    ? { data: [{ id: fulfillmentId, shipped_at: new Date(), items: [{ line_item_id: item.id, quantity: 1 }] }] }
    : graph(input)) as typeof query.graph
  svc.client.call = (async () => ({ traceNo: "LOCAL123NZ", traceStatus: 1,
    destinationTraceInfo: { traceNodes: [{ description: "Arrived at Auckland processing centre", recordTime: Date.now() - 1000 }] } })) as typeof svc.client.call
  await svc.createBuckyDropShopOrders({ order_id: order.id, exchange_id: exchange.id, partner_order_no: `LOCAL-EMAIL-${exchange.id}`,
    status: "shipped", tracking: { version: 1, parcels: { local_parcel: { tracking_number: "LOCAL123NZ", fulfillment_id: fulfillmentId, synced_at: new Date().toISOString() } } } })
  await run(); await run()
  assert.equal(sent.length, 4); assert.match(sent[2].subject, /replacement has shipped/); assert.match(sent[3].subject, /arrived in NZ/)
  assert.match(sent[2].html!, /LOCAL123NZ/); assert.match(sent[3].html!, /LOCAL123NZ/)
  const deliveries = await svc.listBuckyDropExchangeEmailDeliveries({ exchange_id: exchange.id })
  assert.equal(deliveries.length, 4); assert(deliveries.every(delivery => delivery.status === "sent"))
  assert.equal((await svc.retrieveBuckyDropExchangeEmailFlow(flow.id)).status, "completed")
  console.log("PASS: native exchange enrollment, exact 24h preparing due date, four rendered tracked messages, replacement-only items, parcel stages and replay deduplication. Providers stubbed: no email or BuckyDrop call sent.")
}
