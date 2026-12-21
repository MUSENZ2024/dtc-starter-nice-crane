import { createWorkflow, transform, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { acquireLockStep, releaseLockStep } from "@medusajs/medusa/core-flows"
import { syncBuckyDropTrackingStep, type SyncTrackingInput } from "./steps/sync-buckydrop-tracking"

export const syncBuckyDropTrackingWorkflow = createWorkflow("sync-buckydrop-tracking", function (input: SyncTrackingInput) {
  const orderKey = transform(input, data => `buckydrop-tracking-order:${data.order_id}`)
  acquireLockStep({ key: orderKey, timeout: 5, ttl: 900 })
  const key = transform(input, data => `buckydrop-tracking:${data.record_id}`)
  acquireLockStep({ key, timeout: 5, ttl: 900 }).config({ name: "acquire-record-lock" })
  const result = syncBuckyDropTrackingStep(input)
  releaseLockStep({ key })
  releaseLockStep({ key: orderKey }).config({ name: "release-order-lock" })
  return new WorkflowResponse(result)
})
