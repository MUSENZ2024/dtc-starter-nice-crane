import * as React from "react"
;(globalThis as any).React = React
jest.mock("@medusajs/framework/workflows-sdk", () => ({ createStep: (_: string, handler: unknown) => handler, StepResponse: class { constructor(public data: any) {} } }))
jest.mock("../send-tracked-email", () => ({ sendTrackedEmail: jest.fn() }))
jest.mock("../cart-recovery-offer", () => ({ existingRecoveryOffer: jest.fn(), offerValue: () => "$20.00" }))
jest.mock("../cart-recovery-cart", () => ({ recoveryCart: jest.fn(), currentRecoverySnapshot: jest.fn() }))
import { sendAbandonedCartEmailEventStep } from "../../workflows/steps/send-abandoned-cart-email-event"
import { sendTrackedEmail } from "../send-tracked-email"
import { recoveryCart, currentRecoverySnapshot } from "../cart-recovery-cart"
import { existingRecoveryOffer } from "../cart-recovery-offer"
const invoke = sendAbandonedCartEmailEventStep as unknown as (input: any, context: any) => Promise<{ data: any }>
function setup(overrides: any = {}) {
  const snapshot = { cart_id: "cart", email: "preview@example.invalid", customer_name: "Taylor", segment: "first_time", currency_code: "nzd", items: [{ id: "item", title: "Selected shoe", quantity: 1, unitPrice: 160 }], recovery_assignment: { version: 2, timing_minutes: 30, offer_framing: "explicit" }, recovery_configuration: { steps: [{ delay_hours: 0 }, { delay_hours: 24 }, { delay_hours: 48 }, { delay_hours: 72 }] } }
  const service = { retrieveAbandonedCartEmailEvent: jest.fn().mockResolvedValue({ id: "e", campaign_id: "c", cart_id: "cart", sequence_number: 2, status: "scheduled", subject: "Re: cart #ACTUAL", tracking_token: "token" }), retrieveAbandonedCartCampaign: jest.fn().mockResolvedValue({ id: "c", email: snapshot.email, status: "active", snapshot, abandoned_at: new Date(Date.now() - 2 * 86400000) }), listAbandonedCartEmailEvents: jest.fn().mockResolvedValue([{ status: "sent", sent_at: new Date(Date.now() - 25 * 3600000) }]), updateAbandonedCartEmailEvents: jest.fn(), updateAbandonedCartCampaigns: jest.fn() }
  const marketing = { listEmailFlowControls: jest.fn().mockResolvedValue([]), listMarketingSubscribers: jest.fn().mockResolvedValue(overrides.noProfile ? [] : [{ id: "sub", status: "subscribed" }]) }
  const liveCart = { id: "cart", email: snapshot.email, items: snapshot.items, updated_at: new Date(Date.now() - 2 * 3600000), ...overrides.cart }
  ;(recoveryCart as jest.Mock).mockResolvedValue(liveCart)
  ;(currentRecoverySnapshot as jest.Mock).mockResolvedValue(snapshot)
  ;(existingRecoveryOffer as jest.Mock).mockResolvedValue(null)
  ;(sendTrackedEmail as jest.Mock).mockResolvedValue([{ id: "notification" }])
  const query = { graph: jest.fn().mockResolvedValue({ data: overrides.orders || [] }) }
  const container = { resolve: (key: string) => key === "marketing" ? marketing : key === "query" ? query : service }
  return { service, container }
}
beforeEach(() => { jest.clearAllMocks(); process.env.MARKETING_TOKEN_SECRET = "test-only-secret" })
it("dispatches Melissa's stage as a personal HTML note with text fallback, using the monitored reply mailbox as From", async () => {
  const { container, service } = setup()
  expect((await invoke({ event_id: "e" }, { container })).data.sent).toBe(true)
  const sent = (sendTrackedEmail as jest.Mock).mock.calls[0][1]
  expect(sent.from).toBe("Melissa | Customer Relations <support@musenz.com>")
  expect(sent.content.html).toContain(">Finish my order →</a>")
  expect(sent.content.text).toContain("Melissa | Customer Relations")
  expect(sent.content.subject).toBe("Re: cart #ACTUAL")
  expect(sent.idempotency_key).toBe("recovery:e")
  expect(service.updateAbandonedCartCampaigns).toHaveBeenLastCalledWith(expect.objectContaining({ snapshot: expect.objectContaining({ recovery_exposures: expect.objectContaining({ e: expect.objectContaining({ eligible_offer: false }) }) }) }))
})
it("defers resumed shopping rather than emailing during checkout", async () => {
  const { container, service } = setup({ cart: { updated_at: new Date() } })
  expect((await invoke({ event_id: "e" }, { container })).data.sent).toBe(false)
  expect(sendTrackedEmail).not.toHaveBeenCalled()
  expect(service.updateAbandonedCartEmailEvents).toHaveBeenCalledWith(expect.objectContaining({ scheduled_at: expect.any(Date) }))
})
it("stops after a purchase on another cart", async () => {
  const { container } = setup({ orders: [{ id: "new-order" }] })
  expect((await invoke({ event_id: "e" }, { container })).data.sent).toBe(false)
  expect(sendTrackedEmail).not.toHaveBeenCalled()
})
it("preserves cart-only recovery without inventing newsletter enrollment", async () => {
  const { container } = setup({ noProfile: true })
  expect((await invoke({ event_id: "e" }, { container })).data.sent).toBe(true)
  const content = (sendTrackedEmail as jest.Mock).mock.calls[0][1].content
  expect(content.html).toContain(">Unsubscribe</a>")
  expect(content.text).toContain("Unsubscribe:")
  expect(content.text).not.toContain("code still works")
})
