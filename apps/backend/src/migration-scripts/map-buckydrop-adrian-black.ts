import type { ExecArgs } from "@medusajs/framework/types"
import { mapAdrianSuppliersWorkflow } from "../workflows/map-adrian-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapAdrianSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-adrian-mapping VERIFIED ${JSON.stringify(result)}`)
}
