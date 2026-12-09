import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareAdrianMappingsStep, createAdrianMappingsStep, updateAdrianMappingsStep, verifyAdrianMappingsStep } from "./steps/map-adrian-suppliers"

export const mapAdrianSuppliersWorkflow = createWorkflow(
  "map-adrian-suppliers",
  function () {
    const plan = prepareAdrianMappingsStep()
    const created = createAdrianMappingsStep(plan)
    const updated = updateAdrianMappingsStep({ plan, created })
    const verified = verifyAdrianMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
