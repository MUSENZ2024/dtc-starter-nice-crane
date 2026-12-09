import type { ExecArgs } from "@medusajs/framework/types"
import { mapMexicoBlackWhiteSuppliersWorkflow } from "../workflows/map-mexico-black-white-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapMexicoBlackWhiteSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-mexico-black-white-mapping VERIFIED ${JSON.stringify(result)}`)
}
