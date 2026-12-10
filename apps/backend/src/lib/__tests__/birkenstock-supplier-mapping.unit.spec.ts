jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, invoke: unknown, compensate: unknown) => ({ invoke, compensate }),
  StepResponse: class { constructor(public output: unknown, public compensation?: unknown) {} },
}))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))

import { BIRKENSTOCK_SUPPLIER_PRODUCTS, BIRKENSTOCK_EXPECTED_VARIANTS, planBirkenstockMappings } from "../birkenstock-supplier-mapping"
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

it("maps all selected EU variants to the confirmed camel suede and wine-red supplier SKUs", () => {
  const rows = planBirkenstockMappings(fixture().products)
  expect(rows).toHaveLength(BIRKENSTOCK_EXPECTED_VARIANTS)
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
  expect(planBirkenstockMappings([...products, { ...products[0], handle: `${products[0].handle}-eu37-nz-stock-clearance` }])).toHaveLength(BIRKENSTOCK_EXPECTED_VARIANTS)
  const wrong = structuredClone(products)
  wrong[0].variants[0].title = "36.5"
  expect(() => planBirkenstockMappings(wrong)).toThrow("Unsupported")
  wrong[0].external_id = "wrong"
  expect(() => planBirkenstockMappings(wrong)).toThrow("identity changed")
})

it("persists and audits every mapping and performs no writes on repeat runs", async () => {
  const { svc, context } = fixture()
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: BIRKENSTOCK_EXPECTED_VARIANTS, created: BIRKENSTOCK_EXPECTED_VARIANTS, updated: 0 })
  expect((await execute(context)).verified.output).toMatchObject({ verified: true, matching_active: BIRKENSTOCK_EXPECTED_VARIANTS, created: 0, updated: 0 })
  const json = jest.fn()
  await GET({ scope: context.container } as any, { json } as any)
  expect(json.mock.calls[0][0]).toMatchObject({ verified: true, matching_active: BIRKENSTOCK_EXPECTED_VARIANTS })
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

 it("maps Naples grey green one-to-one without sizing down", () => {
  const rows = planBirkenstockMappings(fixture().products).filter(r=>r.spu_code === "1049579242538")
  expect(rows).toHaveLength(11)
  for (let size=35; size<=45; size++) {
    expect(rows.find(r=>r.variant_id === `birkenstock-naples-wrapped-suede-leather-taupe-${size}`)).toMatchObject({sku_code:{"45": "6081035309066", "40": "6081035309051", "41": "6081035309054", "42": "6081035309057", "43": "6081035309060", "44": "6081035309063", "35": "6081035309075", "36": "6081035309078", "37": "6081035309072", "38": "6081035309048", "39": "6081035309081"}[String(size)],cost_cny:130,supplier_attribute:`Grey green threaded / 灰绿穿线 / EU ${size}`,active:true})
  }
})

it("replaces all Naples mappings from the old supplier and can restore them on rollback", async () => {
 const {saved,context} = fixture()
 await execute(context)
 const oldRows = [...saved.values()].filter(r=>r.spu_code === "1049579242538").map(r=>({...r,spu_code:"1029694303241",sku_code:"old-"+r.variant_id,product_link:"https://detail.1688.com/offer/1029694303241.html",supplier_attribute:"old grey green",cost_cny:135}))
 oldRows.forEach(r=>saved.set(r.id,r))
 const result = await execute(context)
 expect(result.verified.output).toMatchObject({verified:true,matching_active:33,created:0,updated:11})
 for(const old of oldRows) expect(saved.get(old.id)).toMatchObject({spu_code:"1049579242538",product_link:"https://detail.1688.com/offer/1049579242538.html",cost_cny:130,active:true})
 await update.compensate(result.updated.compensation,context)
 for(const old of oldRows) expect(saved.get(old.id)).toEqual(old)
})
