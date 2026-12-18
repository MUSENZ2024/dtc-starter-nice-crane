import type { ExecArgs } from "@medusajs/framework/types"
import { mapMexicoBeigeGrassGreenSuppliersWorkflow } from "../workflows/map-mexico-beige-grass-green-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapMexicoBeigeGrassGreenSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-mexico-beige-grass-green-mapping VERIFIED ${JSON.stringify(result)}`)
}
