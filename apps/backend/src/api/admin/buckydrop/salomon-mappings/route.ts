import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../modules/buckydrop/service"
import { planSalomonMappings, SALOMON_SUPPLIER_PRODUCTS } from "../../../../lib/salomon-supplier-mapping"

// Read-only authenticated audit of saved Salomon supplier mappings.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "external_id", "variants.id", "variants.title", "variants.sku"],
    filters: { handle: SALOMON_SUPPLIER_PRODUCTS.map((p) => p.handle) },
    pagination: { take: 40 },
  })
  const plan = planSalomonMappings(data)
  const saved = await svc.listBuckyDropVariantMaps({
    variant_id: [...plan.rows.map((r) => r.variant_id), ...plan.skipped.map((r) => r.variant_id)],
  }, { take: 1000 })
  const byVariant = new Map(saved.map((r) => [r.variant_id, r]))
  const mismatched = plan.rows.filter((expected) => {
    const actual = byVariant.get(expected.variant_id)
    return !actual || Object.entries(expected).some(([key, value]) =>
      key === "cost_cny" ? Number(actual.cost_cny) !== value : actual[key] !== value
    )
  }).map((r) => r.variant_id)
  const unsupportedActive = plan.skipped.filter((s) => byVariant.get(s.variant_id)?.active)
  const sampleIds = ["SALOMON-XT6-474506-11", "SALOMON-XT6-474506-6", "SALOMON-XT6-413949-4", "SALOMON-XT6-475822-5"]
  const samples = data.flatMap((p) => (p.variants ?? []).flatMap((v) => {
    if (!v || !sampleIds.includes(v.sku ?? "")) return []
    const row = byVariant.get(v.id)
    return [{ muse_sku: v.sku, variant_id: v.id, supplier: row ? {
      spu_code: row.spu_code, sku_code: row.sku_code, supplier_attribute: row.supplier_attribute,
      cost_cny: Number(row.cost_cny), active: row.active,
    } : null }]
  }))
  res.json({
    verified: plan.rows.length === 631 && mismatched.length === 0 && unsupportedActive.length === 0,
    products: data.length,
    expected: plan.rows.length,
    matching_active: plan.rows.length - mismatched.length,
    remarked: plan.rows.filter((r) => byVariant.get(r.variant_id)?.supplier_attribute?.includes("REMARK:")).length,
    mismatched_variant_ids: mismatched,
    unavailable: plan.skipped,
    unsupported_active: unsupportedActive,
    samples,
  })
}
