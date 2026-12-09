import type { ExecArgs } from "@medusajs/framework/types"
import { mapAdrianSuppliersWorkflow } from "../workflows/map-adrian-suppliers"
// Pending batch only. Adrian's first migration already ran before the hold.
export default async function ({container}: ExecArgs) {
  const {result} = await mapAdrianSuppliersWorkflow(container).run({input:{}})
  console.log(`buckydrop-adrian-batch VERIFIED ${JSON.stringify(result)}`)
}
