import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareCodeTrainerMappingsStep, createCodeTrainerMappingsStep, updateCodeTrainerMappingsStep, verifyCodeTrainerMappingsStep } from "./steps/map-code-trainer-suppliers"

export const mapCodeTrainerSuppliersWorkflow = createWorkflow(
  "map-code-trainer-suppliers",
  function () {
    const plan = prepareCodeTrainerMappingsStep()
    const created = createCodeTrainerMappingsStep(plan)
    const updated = updateCodeTrainerMappingsStep({ plan, created })
    const verified = verifyCodeTrainerMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
