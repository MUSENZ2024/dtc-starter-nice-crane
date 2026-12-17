jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))

import { buildShopOrderPayload, isBuckyDropShippingProtection, type OrderForBuckyDrop } from "../buckydrop-order"
import { prepareBuckyDropOrder } from "../prepare-buckydrop-order"
import { POST } from "../../api/admin/buckydrop/orders/[id]/submit/route"
import { GET } from "../../api/admin/buckydrop/orders/[id]/preview/route"

const protection = { id: "protection", product_id: "prod_01KTX62PPD4TF6AYBE5EDGQ9JK", product_handle: "shipping-protection", product_title: "Shipping Protection", variant_id: "variant_01KTX62PTMAH55ARCGGA1N03FS", quantity: 1, unit_price: 7.99 }
const shoe = { id: "shoe", title: "Boston", product_title: "Boston", variant_id: "shoe-39", quantity: 2, unit_price: 150 }
const map = { variant_id: "shoe-39", platform: "ALIBABA", spu_code: "supplier", sku_code: "sku-39", cost_cny: 88, supplier_attribute: "Camel / EU 39" }
const order: OrderForBuckyDrop = { id: "order-test", currency_code: "nzd", email: "private@example.invalid", shipping_address: { first_name: "Test", address_1: "Private address", city: "Auckland", country_code: "nz" }, items: [protection, shoe] }

function fixture(input = order, maps = [map]) {
  const svc = {
    listBuckyDropShopOrders: jest.fn(async () => []),
    listBuckyDropVariantMaps: jest.fn(async (_filter: unknown, _config?: unknown) => maps),
    createShopOrder: jest.fn(),
    createBuckyDropShopOrders: jest.fn(),
    updateBuckyDropShopOrders: jest.fn(),
  }
  const graph = jest.fn(async (_query: any) => ({ data: _query.entity === "order_exchange" ? [] : [structuredClone(input)] }))
  const scope: any = { resolve: (key) => key === "buckydrop" ? svc : { graph } }
  return { svc, scope, graph }
}

it("recognizes protection by stable IDs, canonical handle and historical titles, but not a similarly named physical product", () => {
  for (const item of [
    { id: "p", variant_id: protection.variant_id, title: "Renamed", unit_price: 1 },
    { id: "p", product_id: protection.product_id, unit_price: 1 },
    { id: "p", product_handle: "shipping-protection", unit_price: 1 },
    { id: "p", product_title: "  SHIPPING  PROTECTION  ", unit_price: 1 },
    { id: "p", title: "Shipping Protection", product_title: null, unit_price: 1 },
  ]) expect(isBuckyDropShippingProtection(item)).toBe(true)
  expect(isBuckyDropShippingProtection({ ...shoe, product_title: "Shipping Protection Jacket" })).toBe(false)
  expect(isBuckyDropShippingProtection({ ...shoe, title: "Shipping Protection" })).toBe(false)
})

it("excludes all protection lines before SKU/price checks, even if a protection SKU was mapped", () => {
  const input = structuredClone(order)
  input.items!.push({ ...protection, id: "second-protection", variant_id: null, unit_price: "invalid" })
  const payload = buildShopOrderPayload(input, [map, { ...map, variant_id: protection.variant_id, sku_code: "must-never-send" }])
  expect(payload.productList).toEqual([expect.objectContaining({ skuCode: "sku-39", productCount: 2, productAttribute: "Camel / EU 39" })])
  expect(JSON.stringify(payload)).not.toContain("must-never-send")
  expect(input.items).toHaveLength(3)
})

it("continues to block unmapped physical items and protection-only orders", () => {
  expect(() => buildShopOrderPayload(order, [])).toThrow("shoe-39")
  expect(() => buildShopOrderPayload({ ...order, items: [protection] }, [])).toThrow("no physical items")
})

it("queries only physical variant mappings, including every row on large orders", async () => {
  const { scope, svc, graph } = fixture()
  await prepareBuckyDropOrder(scope, order.id)
  expect(svc.listBuckyDropVariantMaps).toHaveBeenCalledWith({ variant_id: ["shoe-39"], active: true }, { take: 1 })
  expect(graph.mock.calls[0][0].fields).toContain("items.product_handle")
  expect(svc.createShopOrder).not.toHaveBeenCalled()
  const many = Array.from({ length: 30 }, (_, n) => ({ ...shoe, id: `shoe-${n}`, variant_id: `v-${n}` }))
  const large = fixture({ ...order, items: [...many, protection] }, many.map((i) => ({ ...map, variant_id: i.variant_id })))
  expect((await prepareBuckyDropOrder(large.scope, order.id)).payload.productList).toHaveLength(30)
  expect(large.svc.listBuckyDropVariantMaps.mock.calls[0][1]).toEqual({ take: 30 })
})

it("uses the same protection-free preparation for actual submission dry-run and read-only preview", async () => {
  const { svc, scope } = fixture()
  const json = jest.fn()
  const response: any = { json, status: jest.fn().mockReturnThis() }
  await POST({ scope, params: { id: order.id }, body: { dryRun: true } } as any, response)
  expect(json.mock.calls[0][0].payload.productList).toHaveLength(1)
  await GET({ scope, params: { id: order.id } } as any, response)
  const preview = json.mock.calls[1][0]
  expect(preview).toMatchObject({ ready: true, excluded: [expect.objectContaining({ item_id: "protection" })] })
  expect(preview.product_list).toHaveLength(1)
  expect(JSON.stringify(preview)).not.toContain("Private address")
  expect(JSON.stringify(preview)).not.toContain("private@example.invalid")
  expect(svc.createShopOrder).not.toHaveBeenCalled()
  expect(svc.createBuckyDropShopOrders).not.toHaveBeenCalled()
})
