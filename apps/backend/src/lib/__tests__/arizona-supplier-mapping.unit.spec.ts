jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, invoke: unknown, compensate: unknown) => ({ invoke, compensate }),
  StepResponse: class { constructor(public output: unknown, public compensation?: unknown) {} },
}))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))

import { ARIZONA_SUPPLIER_PRODUCTS, planArizonaMappings } from "../arizona-supplier-mapping"
import { buildShopOrderPayload } from "../buckydrop-order"
import { prepareArizonaMappingsStep, createArizonaMappingsStep, updateArizonaMappingsStep, verifyArizonaMappingsStep } from "../../workflows/steps/map-arizona-suppliers"
import { GET } from "../../api/admin/buckydrop/arizona-mappings/route"

const prepare: any = prepareArizonaMappingsStep
const create: any = createArizonaMappingsStep
const update: any = updateArizonaMappingsStep
const verify: any = verifyArizonaMappingsStep

function fixture() {
  const products = ARIZONA_SUPPLIER_PRODUCTS.map((p) => ({
    id: p.handle, handle: p.handle, external_id: p.external_id,
    variants: p.muse_sizes.map((size) => ({ id: `${p.handle}-${size}`, title: size, sku: `${p.muse_sku_prefix}${size}` })),
  }))
  const saved = new Map<string, any>()
  const svc = {
    listBuckyDropVariantMaps: jest.fn(async (filter) => [...saved.values()].filter((r) => filter.variant_id.includes(r.variant_id))),
    createBuckyDropVariantMaps: jest.fn(async (rows) => rows.map((r) => {
      const row = { id: `map-${r.variant_id}`, ...r }; saved.set(row.id, row); return row
    })),
    updateBuckyDropVariantMaps: jest.fn(async (rows) => rows.map((r) => {
      const row = { ...saved.get(r.id), ...r }; saved.set(r.id, row); return row
    })),
    deleteBuckyDropVariantMaps: jest.fn(async (ids) => { ids.forEach((id) => saved.delete(id)) }),
  }
  const context = { container: { resolve: (key) => key === "buckydrop" ? svc : { graph: async () => ({ data: products }) } } }
  return { products, saved, svc, context }
}

async function execute(context) {
  const { output: plan } = await prepare.invoke({}, context)
  const created = await create.invoke(plan, context)
  const updated = await update.invoke({ plan, created: created.output }, context)
  const verified = await verify.invoke({ plan, created: created.output, updated: updated.output }, context)
  return { plan, created, updated, verified }
}

it("maps the five requested colours to verified supplier SKUs with direct EU sizes", () => {
  const { products } = fixture()
  const rows = planArizonaMappings(products)
  expect(rows).toHaveLength(57)
  const expected = [
    ["mocha", "Wine red", "124617971249", "7418417722", 90],
    ["white", "white", "124617971193", "7418417722", 90],
    ["taupe", "Light coffee color", "124618135194", "7418417722", 90],
    ["matte-black", "Black skin", "124618135306", "7418417722", 90],
    ["stone-khaki", "Two word coffee oil wax / GX 2.0 version", "132132777889", "7878859830", 120],
  ]
  for (const [handle, colour, sku, item, cost] of expected) {
    expect(rows.find((r) => r.variant_id === `birkenstock-arizona-${handle}-36`)).toMatchObject({
      sku_code: sku, spu_code: item, cost_cny: cost, supplier_attribute: `${colour} / EU 36`, active: true,
    })
  }
  expect(rows.find((r) => r.variant_id === "birkenstock-arizona-stone-khaki-34")?.sku_code).toBe("132132777885")
  expect(rows.find((r) => r.variant_id === "birkenstock-arizona-stone-khaki-46")?.sku_code).toBe("132132777909")
})

it("does not map NZ-stock siblings or accept changed product identities or non-EU size labels", () => {
  const { products } = fixture()
  const sibling = { ...products[0], handle: "birkenstock-arizona-mocha-nz-stock" }
  expect(planArizonaMappings([...products, sibling])).toHaveLength(57)
  const changed = structuredClone(products)
  changed[0].variants[0].title = "One size too small"
  expect(() => planArizonaMappings(changed)).toThrow("Unsupported")
  changed[0].external_id = "wrong-product"
  expect(() => planArizonaMappings(changed)).toThrow("identity changed")
  expect(() => planArizonaMappings(products.slice(1))).toThrow("Expected one")
})

it("builds an order payload using the selected EU SKU without a size adjustment", () => {
  const { products } = fixture()
  const map = planArizonaMappings(products).find((r) => r.variant_id === "birkenstock-arizona-mocha-39")!
  const payload = buildShopOrderPayload({ id: "test", currency_code: "nzd",
    shipping_address: { first_name: "Test", address_1: "Test address", city: "Auckland", country_code: "nz" },
    items: [{ id: "line", variant_id: map.variant_id, quantity: 1, unit_price: 150 }],
  }, [map])
  expect((payload.productList as object[])[0]).toMatchObject({ skuCode: "124617971255", productAttribute: "Wine red / EU 39", productPrice: 90 })
})

it("creates and verifies all maps, then makes no changes on a repeat run", async () => {
  const { svc, context } = fixture()
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: 57, created: 57, updated: 0 })
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: 57, created: 0, updated: 0 })
  expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
  expect(svc.updateBuckyDropVariantMaps).not.toHaveBeenCalled()
})

it("detects corrupt readback and can compensate creations and updates", async () => {
  const { saved, context } = fixture()
  const first = await execute(context)
  const old = { ...saved.values().next().value, sku_code: "old-sku", product_link: null, supplier_attribute: null }
  saved.set(old.id, old)
  await expect(verify.invoke({ plan: first.plan, created: [], updated: [] }, context)).rejects.toThrow("readback failed")
  const next = await execute(context)
  expect(next.updated.output).toHaveLength(1)
  await update.compensate(next.updated.compensation, context)
  expect(saved.get(old.id)).toMatchObject(old)
  await create.compensate(first.created.compensation, context)
  expect(saved.size).toBe(0)
})

it("audits the saved rows without writing and flags incorrect active mappings", async () => {
  const { saved, svc, context } = fixture()
  await execute(context)
  const json = jest.fn()
  await GET({ scope: context.container } as any, { json } as any)
  expect(json.mock.calls[0][0]).toMatchObject({ verified: true, matching_active: 57 })
  saved.values().next().value.active = false
  await GET({ scope: context.container } as any, { json } as any)
  expect(json.mock.calls[1][0]).toMatchObject({ verified: false, matching_active: 56 })
  expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
})
