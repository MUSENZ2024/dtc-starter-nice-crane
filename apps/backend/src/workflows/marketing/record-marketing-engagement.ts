import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { recordMarketingEngagementStep, type EngagementInput } from "../steps/marketing/record-marketing-engagement"
export const recordMarketingEngagementWorkflow = createWorkflow("record-marketing-engagement-workflow", function (input: EngagementInput) {
  return new WorkflowResponse(recordMarketingEngagementStep(input))
})
