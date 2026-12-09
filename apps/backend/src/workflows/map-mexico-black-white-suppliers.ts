import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareMexicoBlackWhiteMappingsStep, createMexicoBlackWhiteMappingsStep, updateMexicoBlackWhiteMappingsStep, verifyMexicoBlackWhiteMappingsStep } from "./steps/map-mexico-black-white-suppliers"

export const mapMexicoBlackWhiteSuppliersWorkflow = createWorkflow(
  "map-mexico-black-white-suppliers",
  function () {
    const plan = prepareMexicoBlackWhiteMappingsStep()
    const created = createMexicoBlackWhiteMappingsStep(plan)
    const updated = updateMexicoBlackWhiteMappingsStep({ plan, created })
    const verified = verifyMexicoBlackWhiteMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
