jest.mock("@medusajs/framework/workflows-sdk", () => ({ createStep: (_: string, handler: unknown) => handler, StepResponse: class { constructor(public data: any) {} } }))
import { resolveRecoveryUnsubscribeStep } from "../../workflows/steps/marketing/resolve-recovery-unsubscribe"
const invoke = resolveRecoveryUnsubscribeStep as unknown as (input: any, ctx: any) => Promise<{ data: any }>
function setup(profile: any = null, event: any = { status: "sent", campaign_id: "c" }) {
  const carts = { listAbandonedCartEmailEvents: jest.fn().mockResolvedValue(event ? [event] : []), retrieveAbandonedCartCampaign: jest.fn().mockResolvedValue({ email: "Test@Example.Invalid" }) }
  const marketing = { listMarketingSubscribers: jest.fn().mockResolvedValue(profile ? [profile] : []), createMarketingSubscribers: jest.fn().mockResolvedValue({ id: "new" }) }
  return { marketing, container: { resolve: (key: string) => key === "marketing" ? marketing : carts } }
}
it("uses an existing preference profile without creating another", async () => {
  const { marketing, container } = setup({ id: "existing" })
  expect((await invoke({ tracking_token: "valid" }, { container })).data.subscriber_id).toBe("existing")
  expect(marketing.createMarketingSubscribers).not.toHaveBeenCalled()
})
it("creates only a pending preference record at explicit opt-out, never a subscription", async () => {
  const { marketing, container } = setup()
  expect((await invoke({ tracking_token: "valid" }, { container })).data.subscriber_id).toBe("new")
  expect(marketing.createMarketingSubscribers).toHaveBeenCalledWith(expect.objectContaining({ email_normalized: "test@example.invalid", status: "pending", metadata: { created_for: "recovery_unsubscribe", never_opted_in: true } }))
})
it.each([null, { status: "scheduled" }])("rejects missing and unsent recovery events", async event => {
  const { container, marketing } = setup(null, event)
  await expect(invoke({ tracking_token: "invalid" }, { container })).rejects.toThrow()
  expect(marketing.createMarketingSubscribers).not.toHaveBeenCalled()
})
