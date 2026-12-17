jest.mock("@medusajs/framework/workflows-sdk", () => ({ createStep: (_name: string, handler: unknown) => handler,
  StepResponse: class { constructor(public result: unknown) {} } }))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))
jest.mock("../send-tracked-email", () => ({ sendTrackedEmail: jest.fn() }))
jest.mock("../exchange-email-data", () => ({ loadExchangeEmailData: jest.fn(), buildExchangeEmailProps: jest.fn(async (_c, _e, _o, stage) => ({ stage })) }))
jest.mock("@react-email/render", () => ({ render: jest.fn(async () => "<html>exchange</html>") }))
import { loadExchangeEmailData } from "../exchange-email-data"
import { sendTrackedEmail } from "../send-tracked-email"
import { processExchangeEmailsStep } from "../../workflows/steps/process-exchange-emails"

describe("Exchange email lifecycle", () => {
  const now = Date.UTC(2026, 11, 17, 12)
  let flows: any[], deliveries: any[], svc: any, query: any, container: any, data: any, record: any
  const run = (enroll = false) => (processExchangeEmailsStep as any)({ exchange_id: "e1", enroll }, { container })
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(now); jest.clearAllMocks()
    flows = []; deliveries = []; record = undefined
    data = { exchange: { id: "e1", order_id: "o1", additional_items: [{ item_id: "replacement", quantity: 1 }] },
      order: { id: "o1", status: "pending", email: "test@example.invalid", metadata: { muse_order_arrived_nz_email_sent_at: "old" }, shipping_address: { country_code: "nz" } } }
    ;(loadExchangeEmailData as jest.Mock).mockImplementation(async () => data)
    ;(sendTrackedEmail as jest.Mock).mockResolvedValue({ id: "notification1" })
    svc = {
      listBuckyDropExchangeEmailFlows: jest.fn(async () => flows),
      createBuckyDropExchangeEmailFlows: jest.fn(async (row: any) => { const result = { id: "flow1", ...row }; flows.push(result); return result }),
      updateBuckyDropExchangeEmailFlows: jest.fn(async (patch: any) => Object.assign(flows[0], patch)),
      listBuckyDropExchangeEmailDeliveries: jest.fn(async (filter: any) => deliveries.filter(row => row.dedupe_key === filter.dedupe_key)),
      createBuckyDropExchangeEmailDeliveries: jest.fn(async (row: any) => { if (deliveries.some(d => d.dedupe_key === row.dedupe_key)) throw new Error("duplicate"); const result = { id: `d${deliveries.length}`, ...row }; deliveries.push(result); return result }),
      updateBuckyDropExchangeEmailDeliveries: jest.fn(async (patch: any) => Object.assign(deliveries.find(row => row.id === patch.id), patch)),
      listBuckyDropShopOrders: jest.fn(async () => record ? [record] : []),
      client: { call: jest.fn(async () => ({ traceNo: "EB123", traceStatus: 1, destinationTraceInfo: { traceNodes: [{ description: "Arrived at Auckland processing centre", recordTime: now - 1000 }] } })) },
    }
    query = { graph: jest.fn(async ({ entity }: any) => ({ data: entity === "order_change" ? [{ change_type: "exchange", status: "confirmed", confirmed_at: new Date(now) }] : entity === "fulfillment" ? [{ id: "f1", shipped_at: "today", items: [{ line_item_id: "replacement", quantity: 1 }] }] : [] })) }
    container = { resolve: (key: string) => ({ buckydrop: svc, query, logger: { warn: jest.fn(), error: jest.fn() } }[key]) }
  })
  afterEach(() => jest.useRealTimers())
  function shipped() { record = { tracking: { parcels: { p1: { tracking_number: "EB123", fulfillment_id: "f1", synced_at: "now" } } } } }
  it("confirms immediately once and schedules preparing at confirmation plus 24 hours", async () => {
    await run(true); await run(true)
    expect(sendTrackedEmail).toHaveBeenCalledTimes(1)
    expect((sendTrackedEmail as jest.Mock).mock.calls[0][1].category).toBe("exchange_confirmed")
    expect(flows[0].preparing_due_at.getTime()).toBe(now + 86400000)
    jest.setSystemTime(now + 86400000 - 1); await run(); expect(sendTrackedEmail).toHaveBeenCalledTimes(1)
    jest.setSystemTime(now + 86400000); await run(); await run()
    expect((sendTrackedEmail as jest.Mock).mock.calls.map(call => call[1].category)).toEqual(["exchange_confirmed", "exchange_preparing"])
  })
  it("does not enroll historical exchanges just because the cron runs", async () => {
    await run(); expect(flows).toHaveLength(0); expect(sendTrackedEmail).not.toHaveBeenCalled()
  })
  it("does not enroll drafts or canceled exchanges", async () => {
    query.graph.mockResolvedValue({ data: [{ status: "pending" }] }); await run(true)
    expect(sendTrackedEmail).not.toHaveBeenCalled()
    data.exchange.canceled_at = "now"; await run(true); expect(flows).toHaveLength(0)
  })
  it("stops future messages when the exchange is canceled", async () => {
    await run(true); data.exchange.canceled_at = "now"; jest.setSystemTime(now + 86400000); await run()
    expect(flows[0].status).toBe("canceled"); expect(sendTrackedEmail).toHaveBeenCalledTimes(1)
  })
  it("sends shipped and NZ arrival from replacement tracking despite original order email flags", async () => {
    await run(true); jest.setSystemTime(now + 86400000); await run(); shipped(); await run(); await run()
    expect((sendTrackedEmail as jest.Mock).mock.calls.map(call => call[1].category)).toEqual(["exchange_confirmed", "exchange_preparing", "exchange_shipped", "exchange_arrived_nz"])
    expect(flows[0].status).toBe("completed")
  })
  it("waits for BuckyDrop arrival evidence and retries only the lookup", async () => {
    await run(true); shipped(); svc.client.call.mockRejectedValueOnce(new Error("API down")); await run()
    expect(deliveries.some(row => row.stage === "arrived_nz")).toBe(false)
    await run(); expect(deliveries.filter(row => row.stage === "shipped")).toHaveLength(1)
    expect(deliveries.find(row => row.stage === "preparing").status).toBe("skipped")
  })
  it("holds failed mail attempts instead of resending on every cron tick", async () => {
    ;(sendTrackedEmail as jest.Mock).mockRejectedValue(new Error("provider timeout"))
    await run(true); await run(); expect(sendTrackedEmail).toHaveBeenCalledTimes(1)
    expect(deliveries[0].status).toBe("failed")
  })
  it("recovers a provider-accepted message after a checkpoint failure without resending", async () => {
    await run(true); deliveries[0].status = "sending"
    query.graph.mockResolvedValue({ data: [{ status: "success" }] }); await run()
    expect(deliveries[0].status).toBe("sent"); expect(sendTrackedEmail).toHaveBeenCalledTimes(1)
  })
})
