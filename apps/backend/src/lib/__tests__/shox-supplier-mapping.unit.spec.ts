jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, invoke: unknown, compensate: unknown) => ({ invoke, compensate }),
  StepResponse: class { constructor(public output: unknown, public compensation?: unknown) {} },
}))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))

import { SHOX_SUPPLIER_PRODUCTS, planShoxMappings } from "../shox-supplier-mapping"
import { prepareShoxMappingsStep, createShoxMappingsStep, updateShoxMappingsStep, verifyShoxMappingsStep } from "../../workflows/steps/map-shox-suppliers"
import { GET } from "../../api/admin/buckydrop/shox-mappings/route"
import { buildShopOrderPayload } from "../buckydrop-order"

const prepare: any = prepareShoxMappingsStep
const create: any = createShoxMappingsStep
const update: any = updateShoxMappingsStep
const verify: any = verifyShoxMappingsStep

function fixture() {
  const products = SHOX_SUPPLIER_PRODUCTS.map((p) => ({
    id: p.handle, handle: p.handle, external_id: p.external_id,
    variants: Object.entries(p.variant_skus).map(([mens, sku]) => ({ id: `${p.code}-${mens}`, title: `M ${mens} / W ${Number(mens) + 1.5}`, sku })),
  }))
  const saved = new Map<string, any>()
  const svc = {
    listBuckyDropVariantMaps: jest.fn(async (filter) => [...saved.values()].filter((r) => filter.variant_id.includes(r.variant_id))),
    createBuckyDropVariantMaps: jest.fn(async (rows) => rows.map((r) => { const row = { id: `map-${r.variant_id}`, ...r }; saved.set(row.id, row); return row })),
    updateBuckyDropVariantMaps: jest.fn(async (rows) => rows.map((r) => { const row = { ...saved.get(r.id), ...r }; saved.set(r.id, row); return row })),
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

it("maps only the 10 approved colours and reports the 11 exact supplier size gaps", () => {
  const { rows, skipped } = planShoxMappings(fixture().products)
  expect(SHOX_SUPPLIER_PRODUCTS).toHaveLength(10)
  expect(rows).toHaveLength(89)
  expect(skipped).toHaveLength(11)
  expect(skipped.filter((r) => r.code === "HV2520-001").map((r) => r.eu).sort()).toEqual(["42", "43", "44", "45"])
  expect(skipped.filter((r) => r.code === "IH4485-001").map((r) => r.eu).sort()).toEqual(["42", "43", "44", "45"])
  expect(skipped.filter((r) => r.code === "CI7691-001").map((r) => r.eu).sort()).toEqual(["36", "37.5", "38"])
  expect(SHOX_SUPPLIER_PRODUCTS.some((r) => ["AR3566-201", "HJ9609-001", "AV3595-012"].includes(r.code))).toBe(false)
})

it("uses screenshot EU37.5 for M5/W6.5 despite the rounded legacy SKU suffix 37", () => {
  const { rows } = planShoxMappings(fixture().products)
  expect(rows.find((r) => r.variant_id === "IH4485-001-5")).toMatchObject({
    sku_code: "132132708544", cost_cny: 140,
    supplier_attribute: "IH4485-001 / BD 1 version / EU 37.5 (US M 5 / W 6.5)",
  })
  expect(rows.find((r) => r.variant_id === "AR3566-002-5")?.sku_code).toBe("132132490515")
  expect(rows.find((r) => r.variant_id === "AR3566-100-5")?.sku_code).toBe("132132708564")
})

it("excludes NZ stock and refuses inconsistent identities, sizes and variant SKUs", () => {
  const { products } = fixture()
  expect(planShoxMappings([...products, { ...products[0], handle: "nike-shox-tl-metallic-silver-wolf-grey-nz-stock" }]).rows).toHaveLength(89)
  const wrong = structuredClone(products)
  wrong[0].variants[0].title = "M 5 / W 7"
  expect(() => planShoxMappings(wrong)).toThrow("Unrecognized")
  wrong[0].external_id = "wrong-code"
  expect(() => planShoxMappings(wrong)).toThrow("code mismatch")
  expect(() => planShoxMappings(products.slice(1))).toThrow("Expected one")
})

it("builds a Shox payload with EU37.5 and excludes shipping protection", () => {
  const map = planShoxMappings(fixture().products).rows.find((r) => r.variant_id === "IH4485-001-5")!
  const payload = buildShopOrderPayload({ id: "test", currency_code: "nzd",
    shipping_address: { first_name: "Test", address_1: "Test address", city: "Auckland", country_code: "nz" },
    items: [{ id: "shoe", variant_id: map.variant_id, quantity: 1, unit_price: 160 },
      { id: "protection", product_title: "Shipping Protection", quantity: 1, unit_price: 7.99 }],
  }, [map])
  expect(payload.productList).toEqual([expect.objectContaining({ skuCode: "132132708544", productAttribute: map.supplier_attribute, productPrice: 140 })])
})

it("persists and audits 89 mappings and performs no writes on repeat runs", async () => {
  const { svc, context } = fixture()
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: 89, created: 89, updated: 0 })
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: 89, created: 0, updated: 0 })
  const json = jest.fn()
  await GET({ scope: context.container } as any, { json } as any)
  expect(json.mock.calls[0][0]).toMatchObject({ verified: true, matching_active: 89 })
  expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
})

it("detects corrupt rows and supports rollback of updates and creations", async () => {
  const { saved, context } = fixture()
  const first = await execute(context)
  const old = { ...saved.values().next().value, sku_code: "wrong-sku", supplier_attribute: null }
  saved.set(old.id, old)
  await expect(verify.invoke({ plan: first.plan, created: [], updated: [] }, context)).rejects.toThrow("readback failed")
  const next = await execute(context)
  expect(next.updated.output).toHaveLength(1)
  await update.compensate(next.updated.compensation, context)
  expect(saved.get(old.id)).toMatchObject(old)
  await create.compensate(first.created.compensation, context)
  expect(saved.size).toBe(0)
})

it("fails before mutations if an unavailable size already has an active mapping", async () => {
  const { saved, context } = fixture()
  saved.set("old", { id: "old", variant_id: "IH4485-001-11", active: true })
  await expect(prepare.invoke({}, context)).rejects.toThrow("Unavailable Shox size already mapped")
})
