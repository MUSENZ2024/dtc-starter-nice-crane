import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { sendTrackedEmailStep, type TrackedEmailInput } from "../steps/marketing/send-tracked-email"
export const sendTrackedEmailWorkflow = createWorkflow("send-tracked-email-workflow", function (input: TrackedEmailInput) { return new WorkflowResponse(sendTrackedEmailStep(input)) })
