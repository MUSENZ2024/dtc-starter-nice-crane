import { createStep, StepResponse, createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { BUCKYDROP_MODULE } from "../modules/buckydrop"
import type BuckyDropModuleService from "../modules/buckydrop/service"
import { readAdrianHold } from "../lib/adrian-hold"
const prepare = createStep("prepare-adrian-hold", async (_, {container}) => new StepResponse((await readAdrianHold(container)).map(r=>({id:r.id,active:r.active}))))
const hold = createStep("hold-adrian-mappings", async (rows: {id:string;active:boolean}[], {container}) => {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const changed = rows.filter(r=>r.active)
  if (changed.length) await svc.updateBuckyDropVariantMaps(changed.map(r=>({id:r.id,active:false})))
  return new StepResponse(rows.map(r=>r.id), changed)
}, async (previous, {container}) => {
  if (!previous?.length) return
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  await svc.updateBuckyDropVariantMaps(previous)
})
const verify = createStep("verify-adrian-hold", async (_: string[], {container}) => {
  const rows = await readAdrianHold(container)
  if (rows.some(r=>r.active)) throw new Error("Adrian hold readback failed")
  return new StepResponse({verified:true,held:rows.length,active:0,variant_ids:rows.map(r=>r.variant_id)})
})
export const holdAdrianMappingsWorkflow = createWorkflow("hold-adrian-mappings", function () {
  const previous = prepare()
  const ids = hold(previous)
  return new WorkflowResponse(verify(ids))
})
