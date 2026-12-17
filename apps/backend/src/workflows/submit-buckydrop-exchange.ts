import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { submitBuckyDropExchangeStep, type SubmitBuckyDropExchangeInput } from "./steps/submit-buckydrop-exchange"
export const submitBuckyDropExchangeWorkflow = createWorkflow("submit-buckydrop-exchange", function (input: SubmitBuckyDropExchangeInput) {
  const result = submitBuckyDropExchangeStep(input)
  return new WorkflowResponse(result)
})
