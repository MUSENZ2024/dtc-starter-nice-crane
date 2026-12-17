import type { MedusaContainer } from "@medusajs/framework/types"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { processExchangeEmailsWorkflow } from "../workflows/process-exchange-emails"
export default async function sendExchangeEmails(container: MedusaContainer) {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  // Stable pagination: processing can complete flows, so page over all rows and
  // test active status locally rather than shifting an active-only result set.
  for (let skip = 0; ; skip += 100) {
    const flows = await svc.listBuckyDropExchangeEmailFlows({}, { take: 100, skip, order: { id: "ASC" } })
    for (const flow of flows) {
      if (flow.status !== "active") continue
      try { await processExchangeEmailsWorkflow(container).run({ input: { exchange_id: flow.exchange_id } }) }
      catch (error) { container.resolve("logger").warn(`[exchange-email] ${flow.exchange_id}: ${error instanceof Error ? error.message : String(error)}`) }
    }
    if (flows.length < 100) break
  }
}
export const config = { name: "send-exchange-emails", schedule: "*/5 * * * *" }
