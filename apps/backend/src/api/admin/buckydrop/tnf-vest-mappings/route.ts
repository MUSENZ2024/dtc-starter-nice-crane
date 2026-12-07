import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../modules/buckydrop/service"
import { planTnfVestMappings, auditTnfVestMappings, TNF_VEST_SUPPLIER_PRODUCTS } from "../../../../lib/tnf-vest-supplier-mapping"

export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "external_id", "variants.id", "variants.title", "variants.sku"],
    filters: { handle: TNF_VEST_SUPPLIER_PRODUCTS.map((p) => p.handle) },
    pagination: { take: TNF_VEST_SUPPLIER_PRODUCTS.length },
  })
  const plan = planTnfVestMappings(data)
  const stored = await svc.listBuckyDropVariantMaps({
    variant_id: [...plan.rows.map((r) => r.variant_id), ...plan.skipped.map((r) => r.variant_id)],
  }, { take: 2000 })
  const byVariant = new Map(stored.map((r) => [r.variant_id, r]))
  res.json({
    ...auditTnfVestMappings(plan, stored),
    mappings: plan.rows.map(expected => ({ ...expected, stored: byVariant.get(expected.variant_id) })),
  })
}
