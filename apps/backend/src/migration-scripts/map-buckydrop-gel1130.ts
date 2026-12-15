import type { ExecArgs } from "@medusajs/framework/types"
import { mapGel1130SuppliersWorkflow } from "../workflows/map-gel1130-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapGel1130SuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-gel1130-mapping VERIFIED ${JSON.stringify(result)}`)
}
