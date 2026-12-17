import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { processExchangeEmailsStep, type ProcessExchangeEmailsInput } from "./steps/process-exchange-emails"
export const processExchangeEmailsWorkflow = createWorkflow("process-exchange-emails", function (input: ProcessExchangeEmailsInput) {
  const key = transform(input, input => `exchange-emails:${input.exchange_id}`)
  acquireLockStep({ key, timeout: 5, ttl: 900 })
  const result = processExchangeEmailsStep(input)
  releaseLockStep({ key })
  return new WorkflowResponse(result)
})
