import type { ExecArgs } from "@medusajs/framework/types"
import { mapVestXxlSuppliersWorkflow } from "../workflows/map-vest-xxl-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapVestXxlSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-vest-xxl-mapping VERIFIED ${JSON.stringify(result)}`)
}
