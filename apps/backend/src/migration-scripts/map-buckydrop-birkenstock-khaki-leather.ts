import type { ExecArgs } from "@medusajs/framework/types"
import { mapBirkenstockSuppliersWorkflow } from "../workflows/map-birkenstock-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapBirkenstockSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-birkenstock-mapping VERIFIED ${JSON.stringify(result)}`)
}
