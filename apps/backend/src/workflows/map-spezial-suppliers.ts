import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareSpezialMappingsStep, createSpezialMappingsStep, updateSpezialMappingsStep, verifySpezialMappingsStep } from "./steps/map-spezial-suppliers"

export const mapSpezialSuppliersWorkflow = createWorkflow(
  "map-spezial-suppliers",
  function () {
    const plan = prepareSpezialMappingsStep()
    const created = createSpezialMappingsStep(plan)
    const updated = updateSpezialMappingsStep({ plan, created })
    const verified = verifySpezialMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
