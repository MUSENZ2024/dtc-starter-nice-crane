jest.mock("@medusajs/framework/workflows-sdk", () => ({ createStep: (_name: string, handler: unknown) => handler,
  StepResponse: class { constructor(public result: unknown) {} } }))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))
jest.mock("../buckydrop-exchange", () => ({ previewBuckyDropExchange: jest.fn() }))
import { previewBuckyDropExchange } from "../buckydrop-exchange"
import { submitBuckyDropExchangeStep } from "../../workflows/steps/submit-buckydrop-exchange"

describe("Exchange paid submission safety", () => {
  let svc: any, container: any
  const input = { order_id: "order1", exchange_id: "exchange1", fingerprint: "hash" }
  beforeEach(() => {
    ;(previewBuckyDropExchange as jest.Mock).mockResolvedValue({ payload: { partnerOrderNo: "MUSE-X-1" }, fingerprint: "hash" })
    svc = { listBuckyDropShopOrders: jest.fn(async () => []), assertConfigured: jest.fn(),
      createBuckyDropShopOrders: jest.fn(async (data: any) => ({ id: "rec1", ...data })),
      updateBuckyDropShopOrders: jest.fn(async (data: any) => data),
      createShopOrder: jest.fn(async () => ({ success: true, data: { shopOrderNo: "BD1" } })),
    }
    container = { resolve: (key: string) => key === "logger" ? { warn: jest.fn() } : svc }
  })
  const run = () => (submitBuckyDropExchangeStep as any)(input, { container })
  it("durably claims the exchange before the external purchase", async () => {
    await run()
    expect(svc.createBuckyDropShopOrders.mock.invocationCallOrder[0]).toBeLessThan(svc.createShopOrder.mock.invocationCallOrder[0])
    expect(svc.updateBuckyDropShopOrders).toHaveBeenCalledWith(expect.objectContaining({ status: "submitted", shop_order_no: "BD1" }))
  })
  it.each(["submitting", "submitted", "failed", "unknown"])("blocks another purchase after %s", async status => {
    svc.listBuckyDropShopOrders.mockResolvedValue([{ status }])
    await expect(run()).rejects.toThrow("already has")
    expect(svc.createShopOrder).not.toHaveBeenCalled()
  })
  it("does not call the supplier when a concurrent insert wins", async () => {
    svc.createBuckyDropShopOrders.mockRejectedValue(new Error("unique constraint"))
    await expect(run()).rejects.toThrow("unique constraint")
    expect(svc.createShopOrder).not.toHaveBeenCalled()
  })
  it("requires another preview after details change", async () => {
    ;(previewBuckyDropExchange as jest.Mock).mockResolvedValue({ fingerprint: "changed" })
    await expect(run()).rejects.toThrow("Preview the exchange again")
    expect(svc.createShopOrder).not.toHaveBeenCalled()
  })
  it("retains an unknown outcome after a transport timeout", async () => {
    svc.createShopOrder.mockRejectedValue(new Error("timeout"))
    const result = await run()
    expect(result.result.success).toBe(false)
    expect(svc.updateBuckyDropShopOrders).toHaveBeenCalledWith(expect.objectContaining({ status: "unknown" }))
    expect(svc.createShopOrder).toHaveBeenCalledTimes(1)
  })
})
