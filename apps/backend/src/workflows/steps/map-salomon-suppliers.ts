import { createHash } from "node:crypto"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { BUCKYDROP_MODULE } from "../../modules/buckydrop"
import type BuckyDropModuleService from "../../modules/buckydrop/service"
import { planSalomonMappings, SALOMON_SUPPLIER_PRODUCTS, type SalomonMap } from "../../lib/salomon-supplier-mapping"

type SavedMap = SalomonMap & { id: string }
type Plan = {
  rows: SalomonMap[]
  create: SalomonMap[]
  update: SavedMap[]
  previous: SavedMap[]
  skipped: { variant_id: string; code: string; mens_size: string }[]
}

const sameMap = (actual: SalomonMap, expected: SalomonMap) =>
  Object.entries(expected).every(([key, value]) =>
    key === "cost_cny" ? Number(actual.cost_cny) === value : actual[key] === value
  )

export const prepareSalomonMappingsStep = createStep(
  "prepare-salomon-supplier-mappings",
  async (_, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "external_id", "variants.id", "variants.title", "variants.sku"],
      filters: { handle: SALOMON_SUPPLIER_PRODUCTS.map((p) => p.handle) },
      pagination: { take: 40 },
    })
    const { rows, skipped } = planSalomonMappings(data)
    if (rows.length !== 631 || skipped.length !== 9 || skipped.some((s) => s.code !== "478614")) {
      throw new Error("Salomon mapping coverage changed; review before activating")
    }
    const existing = await svc.listBuckyDropVariantMaps(
      { variant_id: [...rows.map((r) => r.variant_id), ...skipped.map((r) => r.variant_id)] },
      { take: 1000 }
    )
    const byVariant = new Map(existing.map((r) => [r.variant_id, r]))
    if (skipped.some((s) => byVariant.get(s.variant_id)?.active)) {
      throw new Error("Unsupported Salomon size already has an active mapping; review required")
    }
    const plan: Plan = { rows, skipped, create: [], update: [], previous: [] }
    for (const row of rows) {
      const previous = byVariant.get(row.variant_id)
      if (!previous) plan.create.push(row)
      else if (!sameMap(previous as unknown as SavedMap, row)) {
        plan.update.push({ id: previous.id, ...row })
        plan.previous.push({
          id: previous.id,
          variant_id: previous.variant_id,
          platform: previous.platform,
          spu_code: previous.spu_code,
          sku_code: previous.sku_code,
          product_link: previous.product_link!,
          supplier_attribute: previous.supplier_attribute!,
          cost_cny: Number(previous.cost_cny),
          active: previous.active,
        })
      }
    }
    return new StepResponse(plan)
  }
)

export const createSalomonMappingsStep = createStep(
  "create-salomon-supplier-mappings",
  async (plan: Plan, { container }) => {
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const rows = plan.create.length ? await svc.createBuckyDropVariantMaps(plan.create) : []
    const ids = rows.map((r) => r.id)
    return new StepResponse(ids, ids)
  },
  async (ids, { container }) => {
    if (!ids?.length) return
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    await svc.deleteBuckyDropVariantMaps(ids)
  }
)

export const updateSalomonMappingsStep = createStep(
  "update-salomon-supplier-mappings",
  async (input: { plan: Plan; created: string[] }, { container }) => {
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const rows = input.plan.update.length ? await svc.updateBuckyDropVariantMaps(input.plan.update) : []
    return new StepResponse(rows.map((r) => r.id), input.plan.previous)
  },
  async (previous, { container }) => {
    if (!previous?.length) return
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    await svc.updateBuckyDropVariantMaps(previous)
  }
)

export const verifySalomonMappingsStep = createStep(
  "verify-salomon-supplier-mappings",
  async (input: { plan: Plan; created: string[]; updated: string[] }, { container }) => {
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const stored = await svc.listBuckyDropVariantMaps(
      { variant_id: input.plan.rows.map((r) => r.variant_id) }, { take: 1000 }
    )
    const byVariant = new Map(stored.map((r) => [r.variant_id, r]))
    for (const expected of input.plan.rows) {
      const actual = byVariant.get(expected.variant_id)
      if (!actual || !sameMap(actual as unknown as SavedMap, expected)) {
        throw new Error(`Salomon mapping readback failed: ${expected.variant_id}`)
      }
    }
    const digest = createHash("sha256").update(JSON.stringify(input.plan.rows)).digest("hex")
    return new StepResponse({
      products: 40,
      verified: stored.length,
      created: input.created.length,
      updated: input.updated.length,
      remarked: input.plan.rows.filter((r) => r.supplier_attribute.includes("REMARK:")).length,
      skipped: input.plan.skipped,
      sha256: digest,
    })
  }
)
