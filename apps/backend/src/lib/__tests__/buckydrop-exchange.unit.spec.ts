jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))
import { exchangeOrderItems, exchangePartnerOrderNo, payloadFingerprint, previewBuckyDropExchange } from "../buckydrop-exchange"
import { buildShopOrderPayload } from "../buckydrop-order"

describe("BuckyDrop exchange preview", () => {
  const order = { id: "order1", display_id: 1377, status: "pending", currency_code: "nzd", email: "test@example.com",
    shipping_address: { first_name: "Test", address_1: "1 Example St", city: "Auckland", country_code: "nz", phone: "021000000" },
    items: [ { id: "original", variant_id: "black-40", unit_price: 100, quantity: 2 },
      { id: "replacement", title: "Shoe", variant_id: "blue-41", unit_price: 100, quantity: 5 } ],
  }
  const exchange = { id: "oexc_123", order_id: "order1", additional_items: [{ item_id: "replacement", quantity: 1 }] }
  const maps = [{ variant_id: "blue-41", platform: "TB", spu_code: "spu", sku_code: "blue41", supplier_attribute: "Blue / EU41", cost_cny: 80 }]
  function setup(change: object = { status: "confirmed", confirmed_at: "2026-12-17" }) {
    const svc = { listBuckyDropVariantMaps: jest.fn(async () => maps) }
    const query = { graph: jest.fn(async ({ entity }: { entity: string }) => ({ data:
      entity === "order" ? [order] : entity === "order_exchange" ? [exchange] : [change] })) }
    return { resolve: (key: string) => key === "query" ? query : svc } as any
  }
  it("sends only replacements using the exchange quantity and supplier attributes", async () => {
    const result = await previewBuckyDropExchange(setup(), order.id, exchange.id)
    expect(result.payload.productList).toEqual([expect.objectContaining({ skuCode: "blue41", productCount: 1, productAttribute: "Blue / EU41" })])
    expect(result.payload.contactName).toBe("Test")
    expect(result.payload.email).toBe(order.email)
    expect(result.payload.partnerOrderNo).not.toBe("MUSE-1377")
  })
  it("rejects an unconfirmed exchange", async () => {
    await expect(previewBuckyDropExchange(setup({ status: "pending" }), order.id, exchange.id)).rejects.toThrow("Confirm the exchange")
  })
  it("rejects canceled and unrelated exchanges", () => {
    expect(() => exchangeOrderItems(order, { ...exchange, canceled_at: "today" })).toThrow()
    expect(() => exchangeOrderItems(order, { ...exchange, order_id: "another" })).toThrow()
  })
  it("rejects missing lines, missing mappings and invalid quantities", () => {
    expect(() => exchangeOrderItems(order, { ...exchange, additional_items: [{ item_id: "missing", quantity: 1 }] })).toThrow()
    const items = exchangeOrderItems(order, exchange)
    expect(() => buildShopOrderPayload({ ...order, items }, [])).toThrow("Unmapped variants")
    expect(() => buildShopOrderPayload({ ...order, items: [{ ...items[0], detail: { quantity: 0 } }] }, maps)).toThrow("valid quantity")
  })
  it("uses stable distinct references within BuckyDrop's 32 character limit", () => {
    expect(exchangePartnerOrderNo(exchange.id)).toHaveLength(32)
    expect(exchangePartnerOrderNo(exchange.id)).toBe(exchangePartnerOrderNo(exchange.id))
    expect(exchangePartnerOrderNo("other")).not.toBe(exchangePartnerOrderNo(exchange.id))
  })
  it("detects changes in supplier SKU, quantity or delivery address", () => {
    expect(payloadFingerprint({ sku: "a" })).not.toBe(payloadFingerprint({ sku: "b" }))
    expect(payloadFingerprint({ quantity: 1 })).not.toBe(payloadFingerprint({ quantity: 2 }))
    expect(payloadFingerprint({ address: "a" })).not.toBe(payloadFingerprint({ address: "b" }))
  })
})
