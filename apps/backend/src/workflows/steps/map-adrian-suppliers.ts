import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { BUCKYDROP_MODULE } from "../../modules/buckydrop"
import type BuckyDropModuleService from "../../modules/buckydrop/service"
import { planAdrianMappings, sameAdrianMap, auditAdrianMappings, ADRIAN_SUPPLIER_PRODUCTS, type AdrianMap, type AdrianUnavailable } from "../../lib/adrian-supplier-mapping"

type SavedMap = AdrianMap & { id: string }
type Plan = { rows: AdrianMap[]; skipped: AdrianUnavailable[]; create: AdrianMap[]; update: SavedMap[]; previous: SavedMap[] }

export const prepareAdrianMappingsStep = createStep(
  "prepare-adrian-supplier-mappings",
  async (_, { container }) => {
    const query = container.resolve(ContainerRegistrationKeys.QUERY)
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const { data } = await query.graph({
      entity: "product",
      fields: ["id", "handle", "external_id", "variants.id", "variants.title", "variants.sku"],
      filters: { handle: ADRIAN_SUPPLIER_PRODUCTS.map((p) => p.handle) },
      pagination: { take: ADRIAN_SUPPLIER_PRODUCTS.length },
    })
    const { rows, skipped } = planAdrianMappings(data)
    const existing = await svc.listBuckyDropVariantMaps({ variant_id: [...rows.map((r) => r.variant_id), ...skipped.map((r) => r.variant_id)] }, { take: 250 })
    const byVariant = new Map(existing.map((r) => [r.variant_id, r]))
    if (skipped.some((r) => byVariant.get(r.variant_id)?.active)) throw new Error("Unavailable Adrian size already mapped; review required")
    const plan: Plan = { rows, skipped, create: [], update: [], previous: [] }
    for (const row of rows) {
      const previous = byVariant.get(row.variant_id)
      if (!previous) plan.create.push(row)
      else if (!sameAdrianMap(previous, row)) {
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

export const createAdrianMappingsStep = createStep(
  "create-adrian-supplier-mappings",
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

export const updateAdrianMappingsStep = createStep(
  "update-adrian-supplier-mappings",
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

export const verifyAdrianMappingsStep = createStep(
  "verify-adrian-supplier-mappings",
  async (input: { plan: Plan; created: string[]; updated: string[] }, { container }) => {
    const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
    const stored = await svc.listBuckyDropVariantMaps({ variant_id: [...input.plan.rows.map((r) => r.variant_id), ...input.plan.skipped.map((r) => r.variant_id)] }, { take: 250 })
    const audit = auditAdrianMappings(input.plan, stored)
    if (!audit.verified) throw new Error(`Adrian mapping readback failed: ${audit.mismatched_variant_ids.join(", ")}`)
    return new StepResponse({ ...audit, created: input.created.length, updated: input.updated.length })
  }
)
