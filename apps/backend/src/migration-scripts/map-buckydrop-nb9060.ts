import type { ExecArgs } from "@medusajs/framework/types"
import { mapNb9060SuppliersWorkflow } from "../workflows/map-nb9060-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapNb9060SuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-nb9060-mapping VERIFIED ${JSON.stringify(result)}`)
}
