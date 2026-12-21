import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareAdditionalMappingsStep, createAdditionalMappingsStep, updateAdditionalMappingsStep, verifyAdditionalMappingsStep } from "./steps/map-additional-suppliers"

export const mapAdditionalSuppliersWorkflow = createWorkflow(
  "map-additional-suppliers",
  function () {
    const plan = prepareAdditionalMappingsStep()
    const created = createAdditionalMappingsStep(plan)
    const updated = updateAdditionalMappingsStep({ plan, created })
    const verified = verifyAdditionalMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
