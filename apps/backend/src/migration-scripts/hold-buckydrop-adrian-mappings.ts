import type { ExecArgs } from "@medusajs/framework/types"
import { holdAdrianMappingsWorkflow } from "../workflows/hold-adrian-mappings"
export default async function ({container}: ExecArgs) {
  const {result} = await holdAdrianMappingsWorkflow(container).run({input:{}})
  console.log(`buckydrop-adrian-hold VERIFIED ${JSON.stringify(result)}`)
}
