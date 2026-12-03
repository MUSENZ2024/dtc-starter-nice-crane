import type { ExecArgs } from "@medusajs/framework/types"
import { mapSalomonSuppliersWorkflow } from "../workflows/map-salomon-suppliers"

// Idempotent deployment setup. Only maps supplier SKUs; never creates a shop order.
export default async function ({ container }: ExecArgs) {
  const { result } = await mapSalomonSuppliersWorkflow(container).run({ input: {} })
  console.log(`buckydrop-salomon-mapping VERIFIED ${JSON.stringify(result)}`)
}
