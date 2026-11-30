import { createWorkflow,WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { manageRecoveryStep,type ManageRecoveryInput } from "../steps/marketing/manage-recovery"
export const manageRecoveryWorkflow=createWorkflow("manage-recovery-workflow",function(input:ManageRecoveryInput){return new WorkflowResponse(manageRecoveryStep(input))})
