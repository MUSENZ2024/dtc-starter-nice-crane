import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../../../../modules/buckydrop"
import type BuckyDropModuleService from "../../../../modules/buckydrop/service"
import { planArizonaMappings, auditArizonaMappings, ARIZONA_SUPPLIER_PRODUCTS } from "../../../../lib/arizona-supplier-mapping"

// Authenticated, read-only audit of the five merchant-selected Arizona colours.
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const svc: BuckyDropModuleService = req.scope.resolve(BUCKYDROP_MODULE)
  const { data } = await query.graph({
    entity: "product",
    fields: ["id", "handle", "external_id", "variants.id", "variants.title", "variants.sku"],
    filters: { handle: ARIZONA_SUPPLIER_PRODUCTS.map((p) => p.handle) },
    pagination: { take: 5 },
  })
  const rows = planArizonaMappings(data)
  const stored = await svc.listBuckyDropVariantMaps({ variant_id: rows.map((r) => r.variant_id) }, { take: 100 })
  const byVariant = new Map(stored.map((r) => [r.variant_id, r]))
  res.json({
    ...auditArizonaMappings(rows, stored),
    colours: ARIZONA_SUPPLIER_PRODUCTS.map((entry) => {
      const product = data.find((p) => p.handle === entry.handle)!
      return {
        handle: entry.handle,
        supplier_colour: entry.colour,
        supplier_item_id: entry.item_id,
        version: entry.version,
        sizes: (product.variants ?? []).filter((v) => !!v).map((v) => {
          const saved = byVariant.get(v!.id)
          return { eu: v!.title, variant_id: v!.id, supplier: saved ? {
            sku_code: saved.sku_code, supplier_attribute: saved.supplier_attribute,
            cost_cny: Number(saved.cost_cny), active: saved.active,
          } : null }
        }),
      }
    }),
  })
}
