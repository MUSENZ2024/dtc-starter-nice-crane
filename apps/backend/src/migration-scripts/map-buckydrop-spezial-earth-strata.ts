import type { ExecArgs } from "@medusajs/framework/types"
import { mapSpezialSuppliersWorkflow } from "../workflows/map-spezial-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapSpezialSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-spezial-mapping VERIFIED ${JSON.stringify(result)}`)
}
