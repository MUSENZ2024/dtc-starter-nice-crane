import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import {
  prepareSalomonMappingsStep,
  createSalomonMappingsStep,
  updateSalomonMappingsStep,
  verifySalomonMappingsStep,
} from "./steps/map-salomon-suppliers"

export const mapSalomonSuppliersWorkflow = createWorkflow(
  "map-salomon-suppliers",
  function () {
    const plan = prepareSalomonMappingsStep()
    const created = createSalomonMappingsStep(plan)
    const updated = updateSalomonMappingsStep({ plan, created })
    const verified = verifySalomonMappingsStep({ plan, created, updated })
    return new WorkflowResponse(verified)
  }
)
