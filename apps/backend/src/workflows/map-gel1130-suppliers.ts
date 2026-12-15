import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareGel1130MappingsStep, createGel1130MappingsStep, updateGel1130MappingsStep, verifyGel1130MappingsStep } from "./steps/map-gel1130-suppliers"

export const mapGel1130SuppliersWorkflow = createWorkflow(
  "map-gel1130-suppliers",
  function () {
    const plan = prepareGel1130MappingsStep()
    const created = createGel1130MappingsStep(plan)
    const updated = updateGel1130MappingsStep({ plan, created })
    const verified = verifyGel1130MappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
