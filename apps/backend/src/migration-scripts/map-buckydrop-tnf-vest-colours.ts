import type { ExecArgs } from "@medusajs/framework/types"
import { mapTnfVestSuppliersWorkflow } from "../workflows/map-tnf-vest-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapTnfVestSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-tnf-vest-mapping VERIFIED ${JSON.stringify(result)}`)
}
