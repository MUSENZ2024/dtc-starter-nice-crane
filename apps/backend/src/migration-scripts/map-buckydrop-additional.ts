import type { ExecArgs } from "@medusajs/framework/types"
import { mapAdditionalSuppliersWorkflow } from "../workflows/map-additional-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapAdditionalSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-additional-mapping VERIFIED ${JSON.stringify(result)}`)
}
