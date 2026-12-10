import type { ExecArgs } from "@medusajs/framework/types"
import { mapBirkenstockSuppliersWorkflow } from "../workflows/map-birkenstock-suppliers"
export default async function ({container}: ExecArgs) {
 const {result} = await mapBirkenstockSuppliersWorkflow(container).run({input:{}})
 console.log(`buckydrop-naples-supplier-switch VERIFIED ${JSON.stringify(result)}`)
}
