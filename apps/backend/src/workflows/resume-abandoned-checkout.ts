import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { resumeAbandonedCheckoutStep } from "./steps/resume-abandoned-checkout"
export const resumeAbandonedCheckoutWorkflow = createWorkflow("resume-abandoned-checkout-workflow", function(input: { cart_id: string; tracking_token: string }) {
  return new WorkflowResponse(resumeAbandonedCheckoutStep(input))
})
