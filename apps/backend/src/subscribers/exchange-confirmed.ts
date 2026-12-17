import type { SubscriberArgs, SubscriberConfig } from "@medusajs/framework"
import { processExchangeEmailsWorkflow } from "../workflows/process-exchange-emails"
export default async function exchangeConfirmed({ event: { data }, container }: SubscriberArgs<{ order_id: string; exchange_id: string }>) {
  await processExchangeEmailsWorkflow(container).run({ input: { exchange_id: data.exchange_id, enroll: true } })
}
export const config: SubscriberConfig = { event: "order.exchange_created" }
