import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { BUCKYDROP_MODULE } from "../../modules/buckydrop"
import type BuckyDropModuleService from "../../modules/buckydrop/service"
import { planVestXxlMappings, sameVestXxlMap, auditVestXxlMappings, VEST_XXL_SUPPLIER_PRODUCTS, type VestXxlMap, type VestXxlUnavailable } from "../../lib/vest-xxl-supplier-mapping"

type SavedMap = VestXxlMap & { id: string }
type Plan = { rows: VestXxlMap[]; skipped: VestXxlUnavailable[]; create: VestXxlMap[]; update: SavedMap[]; previous: SavedMap[] }

export const prepareVestXxlMappingsStep = createStep(
  "prepare-vest-xxl-supplier-mappings",
  async (_, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "external_id", "variants.id", "variants.title", "variants.sku"],
      filters: { handle: VEST_XXL_SUPPLIER_PRODUCTS.map((p) => p.handle) },
      pagination: { take: VEST_XXL_SUPPLIER_PRODUCTS.length },
    })
    const { rows, skipped } = planVestXxlMappings(data)
    const existing = await svc.listBuckyDropVariantMaps({ variant_id: [...rows.map((r) => r.variant_id), ...skipped.map((r) => r.variant_id)] }, { take: 250 })
    const byVariant = new Map(existing.map((r) => [r.variant_id, r]))
    if (skipped.some((r) => byVariant.get(r.variant_id)?.active)) throw new Error("Unavailable VestXxl size already mapped; review required")
    const plan: Plan = { rows, skipped, create: [], update: [], previous: [] }
    for (const row of rows) {
      const previous = byVariant.get(row.variant_id)
      if (!previous) plan.create.push(row)
      else if (!sameVestXxlMap(previous, row)) {
        plan.update.push({ id: previous.id, ...row })
        plan.previous.push({
          id: previous.id,
          variant_id: previous.variant_id,
          platform: previous.platform,
          spu_code: previous.spu_code,
          sku_code: previous.sku_code,
          product_link: previous.product_link,
          supplier_attribute: previous.supplier_attribute,
          cost_cny: Number(previous.cost_cny),
          active: previous.active,
        })
      }
    }
    return new StepResponse(plan)
  }
)

export const createVestXxlMappingsStep = createStep(
  "create-vest-xxl-supplier-mappings",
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

export const updateVestXxlMappingsStep = createStep(
  "update-vest-xxl-supplier-mappings",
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

export const verifyVestXxlMappingsStep = createStep(
  "verify-vest-xxl-supplier-mappings",
  async (input: { plan: Plan; created: string[]; updated: string[] }, { container }) => {
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const stored = await svc.listBuckyDropVariantMaps({ variant_id: [...input.plan.rows.map((r) => r.variant_id), ...input.plan.skipped.map((r) => r.variant_id)] }, { take: 250 })
    const audit = auditVestXxlMappings(input.plan, stored)
    if (!audit.verified) throw new Error(`VestXxl mapping readback failed: ${audit.mismatched_variant_ids.join(", ")}`)
    return new StepResponse({ ...audit, created: input.created.length, updated: input.updated.length })
  }
)
