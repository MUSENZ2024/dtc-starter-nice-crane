import { createWorkflow,WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { saveRecoveryConfigurationStep,type RecoveryConfigurationInput } from "../steps/marketing/save-recovery-configuration"
export const saveRecoveryConfigurationWorkflow=createWorkflow("save-recovery-configuration",function(input:RecoveryConfigurationInput){return new WorkflowResponse(saveRecoveryConfigurationStep(input))})
