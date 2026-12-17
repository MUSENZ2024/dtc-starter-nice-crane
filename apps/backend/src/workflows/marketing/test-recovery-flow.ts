import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { testRecoveryFlowStep } from "../steps/marketing/test-recovery-flow"
export const testRecoveryFlowWorkflow = createWorkflow("test-recovery-flow-workflow", function(input: { confirmation: string }) { return new WorkflowResponse(testRecoveryFlowStep(input)) })
