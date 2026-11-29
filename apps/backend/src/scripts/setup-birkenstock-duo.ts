import type { ExecArgs } from "@medusajs/framework/types"
import { createPromotionsWorkflow } from "@medusajs/medusa/core-flows"
import { DUO_PROMOTION_CODES, duoModelForHandle } from "../lib/birkenstock-duo"

export default async function setupBirkenstockDuo({ container }: ExecArgs) {
  const query = container.resolve("query")
  const { data: products } = await query.graph({ entity: "product", fields: ["id", "handle", "status", "subtitle"], filters: { status: "published" } })
  for (const model of ["Boston"] as const) {
    const ids = products.filter(product => duoModelForHandle(product.handle ?? "") === model && !/nz stock|clearance/i.test(product.subtitle ?? "")).map(product => product.id)
    if (!ids.length) continue
    const { data: existing } = await query.graph({ entity: "promotion", fields: ["id"], filters: { code: DUO_PROMOTION_CODES[model] } })
    if (existing.length) { console.log(`${model} Duo promotion already exists.`); continue }
    await createPromotionsWorkflow(container).run({ input: { promotionsData: [{
      code: DUO_PROMOTION_CODES[model], type: "buyget", status: "active", is_automatic: true,
      rules: [{ attribute: "currency_code", operator: "eq", values: ["nzd"] }],
      application_method: { type: "percentage", target_type: "items", allocation: "each", value: 20, max_quantity: 1000, apply_to_quantity: 1, buy_rules_min_quantity: 1,
        buy_rules: [{ attribute: "items.product.id", operator: "in", values: ids }],
        target_rules: [{ attribute: "items.product.id", operator: "in", values: ids }],
      },
    }] } })
    console.log(`Created ${model} Duo promotion for ${ids.length} Standard Delivery products.`)
  }
}
