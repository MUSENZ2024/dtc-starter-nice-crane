import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { syncBuckyDropTrackingStep } from "./steps/sync-buckydrop-tracking"

export const syncBuckyDropTrackingWorkflow = createWorkflow("sync-buckydrop-tracking", function (input: { record_id: string }) {
  const key = transform(input, data => `buckydrop-tracking:${data.record_id}`)
  acquireLockStep({ key, timeout: 5, ttl: 900 })
  const result = syncBuckyDropTrackingStep(input)
  releaseLockStep({ key })
  return new WorkflowResponse(result)
})
