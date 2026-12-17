jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, handler: unknown) => handler,
  StepResponse: class { constructor(public result: unknown) {} },
}))
jest.mock("@medusajs/medusa/core-flows", () => ({
  createOrderFulfillmentWorkflow: jest.fn(), createOrderShipmentWorkflow: jest.fn(),
}))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))
import { createOrderFulfillmentWorkflow, createOrderShipmentWorkflow } from "@medusajs/medusa/core-flows"
import { syncBuckyDropTrackingStep } from "../../workflows/steps/sync-buckydrop-tracking"

describe("BuckyDrop shipment release integration", () => {
  const now = Date.UTC(2026, 11, 7, 12)
  let record: any, svc: any, query: any, logger: any, container: any, shipment: any, fulfill: any, order: any, logistics: any
  const run = () => (syncBuckyDropTrackingStep as any)({ record_id: "bdso1" }, { container })
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now)
    record = { id: "bdso1", order_id: "order1", partner_order_no: "MUSE-1", status: "shipped", tracking: null }
    order = { id: "order1", status: "pending", items: [{ id: "item1", variant_id: "v1" }], fulfillments: [] }
    logistics = { traceNo: "EB123CN", traceStatus: 1, originTraceInfo: {
      traceNodes: [{ description: "Shipment accepted by carrier", recordTime: now - 1000 }],
    } }
    svc = {
      retrieveBuckyDropShopOrder: jest.fn(async () => record),
      updateBuckyDropShopOrders: jest.fn(async (patch: any) => { record.tracking = JSON.parse(JSON.stringify(patch.tracking)) }),
      listBuckyDropVariantMaps: jest.fn(async () => [{ variant_id: "v1", sku_code: "sku1" }]),
      client: { call: jest.fn(async (path: string) => {
        if (path.endsWith("order/detail")) return { shopOrderInfo: { partnerOrderNo: "MUSE-1" }, poOrderList: [{ orderCode: "PO1" }],
          orderPackageList: [{ packageInfo: { packageCode: "PG1" }, packageDetailList: [{ orderCode: "PO1", skuCode: "sku1", packageQuantity: 1 }] }] }
        if (path.endsWith("pkg/detail")) return { packageCode: "PG1", pkgNormalStatus: 3 }
        return logistics
      }) },
    }
    query = { graph: jest.fn(async ({ entity }: { entity: string }) => ({ data: entity === "order_exchange" ? [] : [order] })) }
    logger = { warn: jest.fn() }
    container = { resolve: (key: string) => ({ buckydrop: svc, query, logger }[key]) }
    fulfill = jest.fn(async () => {
      const f = { id: "ful1", metadata: { buckydrop_package_code: "PG1" }, items: [{ line_item_id: "item1", quantity: 1 }], labels: [] }
      order.fulfillments.push(f)
      return { result: f }
    })
    shipment = jest.fn(async ({ input }: any) => {
      order.fulfillments[0].shipped_at = new Date(now).toISOString()
      order.fulfillments[0].labels = input.labels
    })
    ;(createOrderFulfillmentWorkflow as unknown as jest.Mock).mockReturnValue({ run: fulfill })
    ;(createOrderShipmentWorkflow as unknown as jest.Mock).mockReturnValue({ run: shipment })
  })
  afterEach(() => jest.useRealTimers())
  function aged() { record.tracking = { version: 1, parcels: { PG1: {
    tracking_number: "EB123CN", first_seen_at: new Date(now - 86400000).toISOString(),
  } } } }
  it("observes a new number without writing any fulfillment or sending a notification", async () => {
    await run()
    expect(record.tracking.parcels.PG1.reason).toBe("waiting_24_hours")
    expect(fulfill).not.toHaveBeenCalled()
    expect(shipment).not.toHaveBeenCalled()
  })
  it("continues waiting after 24 hours if the carrier only has electronic information", async () => {
    aged()
    logistics.originTraceInfo.traceNodes[0].description = "Electronic information received"
    await run()
    expect(record.tracking.parcels.PG1.reason).toBe("waiting_for_carrier_scan")
    expect(shipment).not.toHaveBeenCalled()
  })
  it("ships once with the exact MUSE URL and suppresses fulfillment creation notification", async () => {
    aged()
    await run()
    await run()
    expect(fulfill).toHaveBeenCalledTimes(1)
    expect(fulfill.mock.calls[0][0].input.no_notification).toBe(true)
    expect(shipment).toHaveBeenCalledTimes(1)
    expect(shipment.mock.calls[0][0].input).toMatchObject({ no_notification: false,
      labels: [{ tracking_number: "EB123CN", tracking_url: "https://musenz.com/track", label_url: "#" }],
    })
  })
  it("recovers a shipped fulfillment without sending a duplicate notification", async () => {
    aged()
    order.fulfillments = [{ id: "ful1", shipped_at: "done", metadata: { buckydrop_package_code: "PG1" },
      labels: [{ tracking_number: "EB123CN" }], items: [{ line_item_id: "item1", quantity: 1 }] }]
    await run()
    expect(record.tracking.parcels.PG1.synced_at).toBeTruthy()
    expect(shipment).not.toHaveBeenCalled()
    expect(fulfill).not.toHaveBeenCalled()
  })
  it("holds API failures and canceled Medusa orders", async () => {
    aged()
    order.status = "canceled"
    await run()
    expect(shipment).not.toHaveBeenCalled()
    expect(logger.warn).toHaveBeenCalled()
    svc.client.call.mockRejectedValueOnce(new Error("API unavailable"))
    await expect(run()).rejects.toThrow("API unavailable")
    expect(shipment).not.toHaveBeenCalled()
  })
  it("matches a replacement parcel only to its own line even when the original has the same SKU", async () => {
    aged()
    record.exchange_id = "exchange1"
    order.items.push({ id: "replacement", variant_id: "v1" })
    query.graph.mockImplementation(async ({ entity }: { entity: string }) => ({ data: entity === "order_exchange"
      ? [{ id: "exchange1", additional_items: [{ item_id: "replacement", quantity: 1 }] }] : [order] }))
    await run()
    expect(fulfill.mock.calls[0][0].input.items).toEqual([{ id: "replacement", quantity: 1 }])
  })
  it("keeps exchange replacement lines out of an original purchase's tracking", async () => {
    aged()
    order.items.push({ id: "replacement", variant_id: "v1" })
    query.graph.mockImplementation(async ({ entity }: { entity: string }) => ({ data: entity === "order_exchange"
      ? [{ id: "exchange1", additional_items: [{ item_id: "replacement", quantity: 1 }] }] : [order] }))
    await run()
    expect(fulfill.mock.calls[0][0].input.items).toEqual([{ id: "item1", quantity: 1 }])
  })

})
