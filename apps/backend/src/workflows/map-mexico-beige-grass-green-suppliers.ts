import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareMexicoBeigeGrassGreenMappingsStep, createMexicoBeigeGrassGreenMappingsStep, updateMexicoBeigeGrassGreenMappingsStep, verifyMexicoBeigeGrassGreenMappingsStep } from "./steps/map-mexico-beige-grass-green-suppliers"

export const mapMexicoBeigeGrassGreenSuppliersWorkflow = createWorkflow(
  "map-mexico-beige-grass-green-suppliers",
  function () {
    const plan = prepareMexicoBeigeGrassGreenMappingsStep()
    const created = createMexicoBeigeGrassGreenMappingsStep(plan)
    const updated = updateMexicoBeigeGrassGreenMappingsStep({ plan, created })
    const verified = verifyMexicoBeigeGrassGreenMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
