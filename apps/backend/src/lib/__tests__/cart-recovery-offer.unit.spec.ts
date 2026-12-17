import { existingRecoveryOffer } from "../cart-recovery-offer"
function setup(overrides: any = {}) {
  const issuance = { offer_id: "offer", promotion_id: "promo", code: "ISSUED", status: "active", expires_at: new Date(Date.now() + 86400000), ...overrides.issuance }
  const offer = { status: "active", amount_type: "fixed", amount: 20, minimum_spend: 150, currency_code: "nzd", combinable: false, ...overrides.offer }
  const service = { listMarketingSubscribers: jest.fn().mockResolvedValue(overrides.noProfile ? [] : [{ id: "sub", status: "subscribed", ...overrides.profile }]), listMarketingOfferIssuances: jest.fn().mockResolvedValue([issuance]), retrieveMarketingOffer: jest.fn().mockResolvedValue(offer) }
  const query = { graph: jest.fn().mockImplementation(async ({ entity }: any) => ({ data: entity === "order" ? overrides.orders || [] : [{ id: "promo", status: "active", limit: 1, used: 0, ...overrides.promotion }] })) }
  const container = { resolve: (key: string) => key === "query" ? query : service }
  const cart = { email: "test@example.invalid", currency_code: "nzd", item_subtotal: 160, items: [{ product_id: "product", unit_price: 160, quantity: 1, variant: { product: { id: "product", categories: [], tags: [] } } }], ...overrides.cart }
  return { container: container as any, cart, service }
}
it("uses a valid existing issuance without creating or raising an offer", async () => {
  const { container, cart } = setup()
  expect(await existingRecoveryOffer(container, cart)).toMatchObject({ code: "ISSUED", amount: 20, minimum_spend: 150 })
})
it.each([
  { noProfile: true }, { profile: { status: "unsubscribed" } }, { orders: [{ id: "past-order" }] },
  { issuance: { expires_at: new Date(Date.now() - 1000) } }, { issuance: { redeemed_at: new Date() } },
  { offer: { status: "paused" } }, { offer: { currency_code: "aud" } }, { cart: { item_subtotal: 100 } },
  { cart: { promotions: [{ code: "OTHER" }] } }, { profile: { customer_id: "different" } },
  { offer: { excluded_product_ids: { ids: ["product"] } } }, { promotion: { used: 1 } }, { promotion: { status: "draft" } },
])("has no recovery offer when current eligibility fails: %j", async overrides => {
  const { container, cart } = setup(overrides)
  expect(await existingRecoveryOffer(container, cart)).toBeNull()
})
