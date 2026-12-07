import type { ExecArgs } from "@medusajs/framework/types"
import { mapShoxSuppliersWorkflow } from "../workflows/map-shox-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapShoxSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-shox-mapping VERIFIED ${JSON.stringify(result)}`)
}
