import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareVestXxlMappingsStep, createVestXxlMappingsStep, updateVestXxlMappingsStep, verifyVestXxlMappingsStep } from "./steps/map-vest-xxl-suppliers"

export const mapVestXxlSuppliersWorkflow = createWorkflow(
  "map-vest-xxl-suppliers",
  function () {
    const plan = prepareVestXxlMappingsStep()
    const created = createVestXxlMappingsStep(plan)
    const updated = updateVestXxlMappingsStep({ plan, created })
    const verified = verifyVestXxlMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
