import type { ExecArgs } from "@medusajs/framework/types"
import { mapBostonReplacementSuppliersWorkflow } from "../workflows/map-boston-replacement-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapBostonReplacementSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-boston-replacement-mapping VERIFIED ${JSON.stringify(result)}`)
}
