import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareBostonReplacementMappingsStep, createBostonReplacementMappingsStep, updateBostonReplacementMappingsStep, verifyBostonReplacementMappingsStep } from "./steps/map-boston-replacement-suppliers"

export const mapBostonReplacementSuppliersWorkflow = createWorkflow(
  "map-boston-replacement-suppliers",
  function () {
    const plan = prepareBostonReplacementMappingsStep()
    const created = createBostonReplacementMappingsStep(plan)
    const updated = updateBostonReplacementMappingsStep({ plan, created })
    const verified = verifyBostonReplacementMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
