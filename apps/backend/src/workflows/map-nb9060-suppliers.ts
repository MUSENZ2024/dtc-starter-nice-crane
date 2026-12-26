import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareNb9060MappingsStep, createNb9060MappingsStep, updateNb9060MappingsStep, verifyNb9060MappingsStep } from "./steps/map-nb9060-suppliers"

export const mapNb9060SuppliersWorkflow = createWorkflow(
  "map-nb9060-suppliers",
  function () {
    const plan = prepareNb9060MappingsStep()
    const created = createNb9060MappingsStep(plan)
    const updated = updateNb9060MappingsStep({ plan, created })
    const verified = verifyNb9060MappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
