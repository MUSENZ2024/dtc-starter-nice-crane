import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareArizonaMappingsStep, createArizonaMappingsStep, updateArizonaMappingsStep, verifyArizonaMappingsStep } from "./steps/map-arizona-suppliers"

export const mapArizonaSuppliersWorkflow = createWorkflow(
  "map-arizona-suppliers",
  function () {
    const plan = prepareArizonaMappingsStep()
    const created = createArizonaMappingsStep(plan)
    const updated = updateArizonaMappingsStep({ plan, created })
    const verified = verifyArizonaMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
