jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, invoke: unknown, compensate: unknown) => ({ invoke, compensate }),
  StepResponse: class { constructor(public output: unknown, public compensation?: unknown) {} },
}))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))

import { BIRKENSTOCK_SUPPLIER_PRODUCTS, planBirkenstockMappings } from "../birkenstock-supplier-mapping"
import { prepareBirkenstockMappingsStep, createBirkenstockMappingsStep, updateBirkenstockMappingsStep, verifyBirkenstockMappingsStep } from "../../workflows/steps/map-birkenstock-suppliers"
import { GET } from "../../api/admin/buckydrop/birkenstock-mappings/route"

const prepare: any = prepareBirkenstockMappingsStep
const create: any = createBirkenstockMappingsStep
const update: any = updateBirkenstockMappingsStep
const verify: any = verifyBirkenstockMappingsStep

function fixture() {
  const products = BIRKENSTOCK_SUPPLIER_PRODUCTS.map((p) => ({
    id: p.handle, handle: p.handle, external_id: p.external_id,
    variants: p.muse_sizes.map((size) => ({ id: `${p.handle}-${size}`, title: size, sku: `${p.muse_sku_prefix}${size}` })),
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

it("maps all 22 EU variants to the confirmed camel suede and wine-red supplier SKUs", () => {
  const rows = planBirkenstockMappings(fixture().products)
  expect(rows).toHaveLength(22)
  expect(rows.find((r) => r.variant_id === "birkenstock-boston-soft-footbed-suede-faded-khaki-37")).toMatchObject({
    platform: "ALIBABA", spu_code: "979409081161", sku_code: "6104476169987", cost_cny: 88,
    supplier_attribute: "Baotou milk camel color (suede) / 包头奶驼色（绒面） / EU 37",
  })
  expect(rows.find((r) => r.variant_id === "birkenstock-arizona-mocha-leather-39")).toMatchObject({
    platform: "WD", spu_code: "7418417722", sku_code: "124617971255", cost_cny: 90, supplier_attribute: "Wine red / EU 39",
  })
})

it("does not include NZ-stock siblings and fails on changed product identities or sizes", () => {
  const { products } = fixture()
  expect(planBirkenstockMappings([...products, { ...products[0], handle: `${products[0].handle}-eu37-nz-stock-clearance` }])).toHaveLength(22)
  const wrong = structuredClone(products)
  wrong[0].variants[0].title = "36.5"
  expect(() => planBirkenstockMappings(wrong)).toThrow("Unsupported")
  wrong[0].external_id = "wrong"
  expect(() => planBirkenstockMappings(wrong)).toThrow("identity changed")
})

it("persists and audits every mapping and performs no writes on repeat runs", async () => {
  const { svc, context } = fixture()
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: 22, created: 22, updated: 0 })
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: 22, created: 0, updated: 0 })
  const json = jest.fn()
  await GET({ scope: context.container } as any, { json } as any)
  expect(json.mock.calls[0][0]).toMatchObject({ verified: true, matching_active: 22 })
  expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
})

it("detects incorrect readback and compensates both newly created and updated rows", async () => {
  const { saved, context } = fixture()
  const first = await execute(context)
  const old = { ...saved.values().next().value, sku_code: "old-sku", product_link: null }
  saved.set(old.id, old)
  await expect(verify.invoke({ plan: first.plan, created: [], updated: [] }, context)).rejects.toThrow("readback failed")
  const next = await execute(context)
  expect(next.updated.output).toHaveLength(1)
  await update.compensate(next.updated.compensation, context)
  expect(saved.get(old.id)).toMatchObject(old)
  await create.compensate(first.created.compensation, context)
  expect(saved.size).toBe(0)
})
