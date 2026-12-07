import type { ExecArgs } from "@medusajs/framework/types"
import { mapArizonaSuppliersWorkflow } from "../workflows/map-arizona-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapArizonaSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-arizona-mapping VERIFIED ${JSON.stringify(result)}`)
}
