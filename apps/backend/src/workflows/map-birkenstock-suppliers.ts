import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareBirkenstockMappingsStep, createBirkenstockMappingsStep, updateBirkenstockMappingsStep, verifyBirkenstockMappingsStep } from "./steps/map-birkenstock-suppliers"

export const mapBirkenstockSuppliersWorkflow = createWorkflow(
  "map-birkenstock-suppliers",
  function () {
    const plan = prepareBirkenstockMappingsStep()
    const created = createBirkenstockMappingsStep(plan)
    const updated = updateBirkenstockMappingsStep({ plan, created })
    const verified = verifyBirkenstockMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
