jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, invoke: unknown, compensate: unknown) => ({ invoke, compensate }),
  StepResponse: class {
    constructor(public output: unknown, public compensation?: unknown) {}
  },
}))
jest.mock("../../modules/buckydrop", () => ({ BUCKYDROP_MODULE: "buckydrop" }))

import { SALOMON_SUPPLIER_PRODUCTS } from "../salomon-supplier-mapping"
import { prepareSalomonMappingsStep, createSalomonMappingsStep, updateSalomonMappingsStep, verifySalomonMappingsStep } from "../../workflows/steps/map-salomon-suppliers"
import { GET } from "../../api/admin/buckydrop/salomon-mappings/route"

const prepare: any = prepareSalomonMappingsStep
const create: any = createSalomonMappingsStep
const update: any = updateSalomonMappingsStep
const verify: any = verifySalomonMappingsStep

function fixture() {
  const sizes = [4, 4.5, 5, 5.5, 6, 6.5, 7, 7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5]
  const products = SALOMON_SUPPLIER_PRODUCTS.map((p) => ({
    id: p.code, handle: p.handle, external_id: `yupoo-salomon-xt6-${p.code}`,
    variants: sizes.map((n) => ({ id: `${p.code}-${n}`, title: `M ${n} / W ${n + 1}`, sku: `SALOMON-XT6-${p.code}-${n}` })),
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
  return { saved, svc, context }
}

async function execute(context) {
  const { output: plan } = await prepare.invoke({}, context)
  const created = await create.invoke(plan, context)
  const updated = await update.invoke({ plan, created: created.output }, context)
  const verified = await verify.invoke({ plan, created: created.output, updated: updated.output }, context)
  return { plan, created, updated, verified }
}

it("persists and verifies 631 mappings and makes no further writes on a repeat run", async () => {
  const { saved, svc, context } = fixture()
  const first = await execute(context)
  expect(first.verified.output).toMatchObject({ verified: 631, created: 631, updated: 0, remarked: 234 })
  expect(saved.size).toBe(631)
  const second = await execute(context)
  expect(second.verified.output).toMatchObject({ verified: 631, created: 0, updated: 0 })
  expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
  expect(svc.updateBuckyDropVariantMaps).not.toHaveBeenCalled()
})

it("detects bad readback and supports rolling back creations", async () => {
  const { saved, context } = fixture()
  const { output: plan } = await prepare.invoke({}, context)
  const created = await create.invoke(plan, context)
  saved.values().next().value.sku_code = "wrong-sku"
  await expect(verify.invoke({ plan, created: created.output, updated: [] }, context)).rejects.toThrow("readback failed")
  await create.compensate(created.compensation, context)
  expect(saved.size).toBe(0)
})

it("corrects an existing mapping and restores the previous value during rollback", async () => {
  const { saved, context } = fixture()
  await execute(context)
  const previous = { ...saved.values().next().value, sku_code: "old-sku" }
  saved.set(previous.id, previous)
  const { output: plan } = await prepare.invoke({}, context)
  expect(plan.update).toHaveLength(1)
  const updated = await update.invoke({ plan, created: [] }, context)
  expect(saved.get(previous.id).sku_code).not.toBe("old-sku")
  await update.compensate(updated.compensation, context)
  expect(saved.get(previous.id).sku_code).toBe("old-sku")
})

it("audits saved mappings through the read-only admin endpoint", async () => {
  const { saved, svc, context } = fixture()
  await execute(context)
  const json = jest.fn()
  await GET({ scope: context.container } as any, { json } as any)
  expect(json.mock.calls[0][0]).toMatchObject({ verified: true, expected: 631, matching_active: 631, remarked: 234, mismatched_variant_ids: [] })
  expect(svc.createBuckyDropVariantMaps).toHaveBeenCalledTimes(1)
  saved.values().next().value.active = false
  await GET({ scope: context.container } as any, { json } as any)
  expect(json.mock.calls[1][0]).toMatchObject({ verified: false, matching_active: 630 })
})
