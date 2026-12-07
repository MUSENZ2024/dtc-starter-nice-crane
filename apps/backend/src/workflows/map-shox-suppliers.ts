import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareShoxMappingsStep, createShoxMappingsStep, updateShoxMappingsStep, verifyShoxMappingsStep } from "./steps/map-shox-suppliers"

export const mapShoxSuppliersWorkflow = createWorkflow(
  "map-shox-suppliers",
  function () {
    const plan = prepareShoxMappingsStep()
    const created = createShoxMappingsStep(plan)
    const updated = updateShoxMappingsStep({ plan, created })
    const verified = verifyShoxMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
