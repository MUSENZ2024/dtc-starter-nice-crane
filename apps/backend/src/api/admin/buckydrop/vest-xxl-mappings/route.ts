import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../modules/buckydrop/service"
import { planVestXxlMappings, auditVestXxlMappings, VEST_XXL_SUPPLIER_PRODUCTS } from "../../../../lib/vest-xxl-supplier-mapping"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "external_id", "variants.id", "variants.title", "variants.sku"],
    filters: { handle: VEST_XXL_SUPPLIER_PRODUCTS.map((p) => p.handle) },
    pagination: { take: VEST_XXL_SUPPLIER_PRODUCTS.length },
  })
  const plan = planVestXxlMappings(data)
  const stored = await svc.listBuckyDropVariantMaps({
    variant_id: [...plan.rows.map((r) => r.variant_id), ...plan.skipped.map((r) => r.variant_id)],
  }, { take: 250 })
  const byVariant = new Map(stored.map((r) => [r.variant_id, r]))
  res.json({
    ...auditVestXxlMappings(plan, stored),
    colours: VEST_XXL_SUPPLIER_PRODUCTS.map((entry) => ({
      handle: entry.handle, code: entry.variant_sku, supplier_colour: entry.supplier_colour,
      match_basis: "Merchant-approved MUSE XXL to supplier ASIA=XXXL",
      variants: (data.find((p) => p.handle === entry.handle)!.variants ?? []).filter((v) => v?.id === entry.variant_id).map((v) => {
        const row = byVariant.get(v!.id)
        return { variant_id: v!.id, muse_size: v!.title, supplier: row ? {
          sku_code: row.sku_code, supplier_attribute: row.supplier_attribute,
          cost_cny: Number(row.cost_cny), active: row.active,
        } : null }
      }),
    })),
  })
}
