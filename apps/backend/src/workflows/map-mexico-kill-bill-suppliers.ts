import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { prepareMexicoKillBillMappingsStep, createMexicoKillBillMappingsStep, updateMexicoKillBillMappingsStep, verifyMexicoKillBillMappingsStep } from "./steps/map-mexico-kill-bill-suppliers"

export const mapMexicoKillBillSuppliersWorkflow = createWorkflow(
  "map-mexico-kill-bill-suppliers",
  function () {
    const plan = prepareMexicoKillBillMappingsStep()
    const created = createMexicoKillBillMappingsStep(plan)
    const updated = updateMexicoKillBillMappingsStep({ plan, created })
    const verified = verifyMexicoKillBillMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
