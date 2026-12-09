import type { ExecArgs } from "@medusajs/framework/types"
import { mapCodeTrainerSuppliersWorkflow } from "../workflows/map-code-trainer-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapCodeTrainerSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-code-trainer-mapping VERIFIED ${JSON.stringify(result)}`)
}
