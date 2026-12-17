jest.mock("@medusajs/framework/workflows-sdk", () => ({ createStep: (_: string, handler: unknown) => handler, StepResponse: class { constructor(public data: any) {} } }))
jest.mock("@medusajs/medusa/core-flows", () => ({ updateCartPromotionsWorkflow: jest.fn(), listShippingOptionsForCartWorkflow: jest.fn(), refreshCartItemsWorkflow: jest.fn(), confirmVariantInventoryWorkflow: jest.fn() }))
jest.mock("../cart-recovery-cart", () => ({ recoveryCart: jest.fn() }))
jest.mock("../cart-recovery-offer", () => ({ existingRecoveryOffer: jest.fn() }))
import { resumeAbandonedCheckoutStep } from "../../workflows/steps/resume-abandoned-checkout"
import { recoveryCart } from "../cart-recovery-cart"
import { existingRecoveryOffer } from "../cart-recovery-offer"
import { updateCartPromotionsWorkflow, listShippingOptionsForCartWorkflow, refreshCartItemsWorkflow, confirmVariantInventoryWorkflow } from "@medusajs/medusa/core-flows"
const invoke = resumeAbandonedCheckoutStep as unknown as (input: any, ctx: any) => Promise<{ data: any }>
function setup(overrides: any = {}) {
  const event = { id: "e", campaign_id: "c", cart_id: "cart_test", status: "sent", sent_at: new Date(), ...overrides.event }
  const service = { listAbandonedCartEmailEvents: jest.fn().mockResolvedValue([event]), retrieveAbandonedCartCampaign: jest.fn().mockResolvedValue({ id: "c", email: "test@example.invalid" }), updateAbandonedCartEmailEvents: jest.fn(), updateAbandonedCartCampaigns: jest.fn() }
  const cart = { id: "cart_test", email: "test@example.invalid", currency_code: "nzd", sales_channel_id: "sc", items: [{ variant_id: "v", quantity: 1 }], promotions: [], shipping_address: { first_name: "A", last_name: "B", address_1: "1 Test", city: "Auckland", country_code: "nz", postal_code: "1010" }, shipping_methods: [{ shipping_option_id: "so" }], ...overrides.cart }
  ;(recoveryCart as jest.Mock).mockResolvedValue(cart)
  ;(existingRecoveryOffer as jest.Mock).mockResolvedValue(overrides.offer || null)
  ;(updateCartPromotionsWorkflow as unknown as jest.Mock).mockReturnValue({ run: jest.fn().mockResolvedValue({ result: {} }) })
  ;(refreshCartItemsWorkflow as unknown as jest.Mock).mockReturnValue({ run: jest.fn().mockResolvedValue({}) })
  ;(confirmVariantInventoryWorkflow as unknown as jest.Mock).mockReturnValue({ run: jest.fn().mockResolvedValue({}) })
  ;(listShippingOptionsForCartWorkflow as unknown as jest.Mock).mockReturnValue({ run: jest.fn().mockResolvedValue({ result: overrides.options || [{ id: "so" }] }) })
  const container = { resolve: (key: string) => key === "query" ? { graph: jest.fn().mockResolvedValue({ data: [{ id: "v" }] }) } : service }
  return { service, container, cart }
}
beforeEach(() => jest.clearAllMocks())
it.each([{ status: "scheduled" }, { cart_id: "other" }, { sent_at: new Date(Date.now() - 31 * 86400000) }])("rejects invalid/unsent/expired bearer tokens before cart access: %j", async event => {
  const { container } = setup({ event })
  await expect(invoke({ cart_id: "cart_test", tracking_token: "token" }, { container })).rejects.toThrow()
  expect(recoveryCart).not.toHaveBeenCalled()
})
it("restores saved progress and refreshes payment totals", async () => {
  const { container } = setup()
  const result = await invoke({ cart_id: "cart_test", tracking_token: "token" }, { container })
  expect(result.data.next_step).toBe("payment")
  expect((updateCartPromotionsWorkflow as unknown as jest.Mock).mock.results[0].value.run).toHaveBeenCalledWith({ input: expect.objectContaining({ force_refresh_payment_collection: true }) })
})
it("returns to delivery when saved shipping is no longer offered", async () => {
  const { container } = setup({ options: [{ id: "new-option" }] })
  expect((await invoke({ cart_id: "cart_test", tracking_token: "token" }, { container })).data.next_step).toBe("delivery")
})
it("applies only the already issued benefit", async () => {
  const { container } = setup({ offer: { code: "ISSUED-CODE", amount: 20 } })
  await invoke({ cart_id: "cart_test", tracking_token: "token" }, { container })
  expect((updateCartPromotionsWorkflow as unknown as jest.Mock).mock.results[0].value.run).toHaveBeenCalledWith({ input: expect.objectContaining({ promo_codes: ["ISSUED-CODE"] }) })
})
it.each([{ completed_at: new Date() }, { items: [] }, { email: "another@example.invalid" }])("never restores completed/empty/email-mismatched cart: %j", async cart => {
  const { container } = setup({ cart })
  await expect(invoke({ cart_id: "cart_test", tracking_token: "token" }, { container })).rejects.toThrow()
  expect(refreshCartItemsWorkflow).not.toHaveBeenCalled()
})
