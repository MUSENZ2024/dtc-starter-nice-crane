jest.mock("../../modules/marketing", () => ({ MARKETING_MODULE: "marketing" }))
jest.mock("../../workflows/sync-buckydrop-tracking", () => ({ syncBuckyDropTrackingWorkflow: jest.fn() }))
jest.mock("../../workflows/process-exchange-emails", () => ({ processExchangeEmailsWorkflow: jest.fn() }))
jest.mock("../exchange-email-data", () => ({ exchangeIdForShipment: jest.fn(async () => null) }))
jest.mock("../send-tracked-email", () => ({ sendTrackedEmail: jest.fn() }))
jest.mock("../resolve-line-item-image", () => ({ resolveLineItemImages: jest.fn(async () => ({})) }))
jest.mock("@react-email/render", () => ({ render: jest.fn(async () => "<html>shipment</html>"), pretty: jest.fn(async (s: string) => s) }))
jest.mock("../../emails/order-shipped", () => ({ __esModule: true, default: jest.fn(() => null) }))
import handler from "../../subscribers/order-shipped"
import template from "../../emails/order-shipped"
import { syncBuckyDropTrackingWorkflow } from "../../workflows/sync-buckydrop-tracking"
import { sendTrackedEmail } from "../send-tracked-email"

describe("BuckyDrop parcel customer notification", () => {
  let related: any[], order: any, query: any, marketing: any, acknowledge: any, container: any, data: any
  beforeEach(() => {
    jest.clearAllMocks()
    order = { id: "order1", email: "test@example.test", display_id: 1266, currency_code: "nzd", items: [
      { id: "pink", product_title: "Pink Boston", quantity: 1, unit_price: 150 },
      { id: "taupe", product_title: "Taupe Boston", quantity: 1, unit_price: 150 },
    ] }
    related = order.items.map((item: any, index: number) => ({ id: `f${index}`, shipped_at: "done", order: { id: order.id },
      labels: [{ tracking_number: "EB123CN", tracking_url: "https://musenz.com/track" }],
      items: [{ line_item_id: item.id, quantity: 1 }],
    }))
    order.fulfillments = related
    query = { graph: jest.fn(async ({ filters }: any) => ({ data: Array.isArray(filters.id) ? related : [{ ...related[1], order }] })) }
    marketing = { listEmailMessages: jest.fn(async () => []) }
    acknowledge = jest.fn(async () => ({}))
    ;(syncBuckyDropTrackingWorkflow as unknown as jest.Mock).mockReturnValue({ run: acknowledge })
    ;(sendTrackedEmail as jest.Mock).mockResolvedValue([{ id: "notification1" }])
    container = { resolve: (key: string) => ({ query, marketing, notification: {}, logger: { warn: jest.fn(), info: jest.fn(), error: jest.fn() } }[key]) }
    data = { id: "f1", buckydrop_fulfillment_ids: ["f0", "f1"], buckydrop_record_id: "bd1", buckydrop_order_id: "order1",
      buckydrop_package_code: "PG1", tracking_number: "EB123CN", notification_key: "stable-parcel-key" }
  })
  it("sends one email containing both items and acknowledges only after provider acceptance", async () => {
    await handler({ event: { data }, container } as any)
    expect(sendTrackedEmail).toHaveBeenCalledTimes(1)
    expect((template as jest.Mock).mock.calls[0][0].items.map((i: any) => i.id)).toEqual(["pink", "taupe"])
    expect((sendTrackedEmail as jest.Mock).mock.calls[0][1]).toMatchObject({ idempotency_key: "stable-parcel-key", source_event_id: "stable-parcel-key" })
    expect(acknowledge).toHaveBeenCalledTimes(1)
  })
  it("reports the whole parcel shipped when shipping protection is the only unfulfilled service", async () => {
    order.items.push({ id: "protection", product_id: "prod_01KTX62PPD4TF6AYBE5EDGQ9JK", product_title: "Shipping Protection", quantity: 1, unit_price: 3 })
    await handler({ event: { data }, container } as any)
    const props = (template as jest.Mock).mock.calls[0][0]
    expect(props.items.map((i: any) => i.id)).toEqual(["pink", "taupe"])
    expect(props.itemsStillToCome).toEqual([])
    expect((sendTrackedEmail as jest.Mock).mock.calls[0][1].content.subject).toBe("MUSE NZ: Your order has been shipped ✈️")
  })
  it("still reports a genuinely unshipped physical item", async () => {
    order.items.push({ id: "black", product_title: "Black Boston", quantity: 1, unit_price: 150 })
    await handler({ event: { data }, container } as any)
    expect((template as jest.Mock).mock.calls[0][0].itemsStillToCome.map((i: any) => i.id)).toEqual(["black"])
  })
  it("acknowledges a replay without sending again if the ledger already records acceptance", async () => {
    marketing.listEmailMessages.mockResolvedValue([{ status: "sent" }])
    await handler({ event: { data }, container } as any)
    expect(sendTrackedEmail).not.toHaveBeenCalled()
    expect(acknowledge).toHaveBeenCalledTimes(1)
  })
  it("rejects another order's fulfillment instead of notifying the wrong customer", async () => {
    related[0].order.id = "other-order"
    await expect(handler({ event: { data }, container } as any)).rejects.toThrow(/verification/)
    expect(sendTrackedEmail).not.toHaveBeenCalled()
  })
  it("does not acknowledge a failed send and lets the event worker retry", async () => {
    ;(sendTrackedEmail as jest.Mock).mockRejectedValueOnce(new Error("Provider unavailable"))
    await expect(handler({ event: { data }, container } as any)).rejects.toThrow("Provider unavailable")
    expect(acknowledge).not.toHaveBeenCalled()
  })
})
