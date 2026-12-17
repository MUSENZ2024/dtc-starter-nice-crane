jest.mock("../../emails/order-shipped", () => ({ __esModule: true, default: jest.fn(() => null) }))
jest.mock("../exchange-email-data", () => ({ exchangeIdForShipment: jest.fn() }))
jest.mock("../../workflows/process-exchange-emails", () => ({ processExchangeEmailsWorkflow: jest.fn() }))
jest.mock("../send-tracked-email", () => ({ sendTrackedEmail: jest.fn() }))
jest.mock("../resolve-line-item-image", () => ({ resolveLineItemImages: jest.fn(async () => ({})) }))
jest.mock("@react-email/render", () => ({ render: jest.fn(async () => "<html>normal</html>"), pretty: jest.fn(async html => html) }))
import { exchangeIdForShipment } from "../exchange-email-data"
import { processExchangeEmailsWorkflow } from "../../workflows/process-exchange-emails"
import { sendTrackedEmail } from "../send-tracked-email"
import orderShipped from "../../subscribers/order-shipped"
import orderArrived from "../../jobs/send-order-arrived-nz-emails"

describe("Replacement routing stays separate from normal order emails", () => {
  let container: any, run: jest.Mock
  beforeEach(() => {
    jest.clearAllMocks()
    run = jest.fn(async () => ({})); (processExchangeEmailsWorkflow as unknown as jest.Mock).mockReturnValue({ run })
    const fulfillment = { id: "f1", labels: [{ tracking_number: "EB123" }], items: [{ line_item_id: "replacement", quantity: 1 }],
      order: { id: "o1", display_id: 1338, currency_code: "nzd", email: "test@example.invalid", shipping_address: {},
        items: [{ id: "replacement", product_title: "Shoe", variant_title: "Blue / 41", quantity: 1, unit_price: 100 }], fulfillments: [] } }
    container = { resolve: (key: string) => key === "query" ? { graph: jest.fn(async () => ({ data: [fulfillment] })) } : { warn: jest.fn(), info: jest.fn(), error: jest.fn() } }
  })
  it("routes replacement shipment to exchange flow with no normal shipped email", async () => {
    ;(exchangeIdForShipment as jest.Mock).mockResolvedValue("e1")
    await orderShipped({ event: { data: { id: "f1" } }, container } as any)
    expect(run).toHaveBeenCalledWith({ input: { exchange_id: "e1" } })
    expect(sendTrackedEmail).not.toHaveBeenCalled()
  })
  it("keeps normal order shipment mail working", async () => {
    ;(exchangeIdForShipment as jest.Mock).mockResolvedValue(null)
    await orderShipped({ event: { data: { id: "f1" } }, container } as any)
    expect(sendTrackedEmail).toHaveBeenCalledWith(container, expect.objectContaining({ category: "order_shipped" }))
    expect(run).not.toHaveBeenCalled()
  })
  it("respects disabled shipment notifications", async () => {
    await orderShipped({ event: { data: { id: "f1", no_notification: true } }, container } as any)
    expect(exchangeIdForShipment).not.toHaveBeenCalled(); expect(sendTrackedEmail).not.toHaveBeenCalled()
  })
  it("excludes exchange shipments from original-order NZ arrival mail", async () => {
    ;(exchangeIdForShipment as jest.Mock).mockResolvedValue("e1")
    await orderArrived(container)
    expect(exchangeIdForShipment).toHaveBeenCalled()
    expect(sendTrackedEmail).not.toHaveBeenCalled()
  })
})
