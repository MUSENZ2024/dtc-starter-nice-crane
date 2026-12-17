import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { resolveRecoveryUnsubscribeStep } from "../steps/marketing/resolve-recovery-unsubscribe"
import { unsubscribeMarketingProfileWorkflow } from "./unsubscribe-marketing-profile"
export const unsubscribeRecoveryWorkflow = createWorkflow("unsubscribe-recovery-workflow", function(input: { tracking_token: string }) {
  const profile = resolveRecoveryUnsubscribeStep(input)
  const result = unsubscribeMarketingProfileWorkflow.runAsStep({ input: { subscriber_id: profile.subscriber_id, source: "campaign_landing_page" } })
  return new WorkflowResponse(result)
})
