import type { ExecArgs } from "@medusajs/framework/types"
import { mapMexicoKillBillSuppliersWorkflow } from "../workflows/map-mexico-kill-bill-suppliers"

// Cloud runs data migrations during rollout. This creates SKU mappings only.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapMexicoKillBillSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-mexico-kill-bill-mapping VERIFIED ${JSON.stringify(result)}`)
}
