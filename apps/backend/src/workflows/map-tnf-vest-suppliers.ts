import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareTnfVestMappingsStep, createTnfVestMappingsStep, updateTnfVestMappingsStep, verifyTnfVestMappingsStep } from "./steps/map-tnf-vest-suppliers"

export const mapTnfVestSuppliersWorkflow = createWorkflow(
  "map-tnf-vest-suppliers",
  function () {
    const plan = prepareTnfVestMappingsStep()
    const created = createTnfVestMappingsStep(plan)
    const updated = updateTnfVestMappingsStep({ plan, created })
    const verified = verifyTnfVestMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
