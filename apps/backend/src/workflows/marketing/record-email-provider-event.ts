import { createWorkflow, WorkflowResponse } from "@medusajs/framework/workflows-sdk"
import { recordEmailProviderEventStep,type ProviderEventInput } from "../steps/marketing/record-email-provider-event"
export const recordEmailProviderEventWorkflow=createWorkflow("record-email-provider-event-workflow",function(input:ProviderEventInput){return new WorkflowResponse(recordEmailProviderEventStep(input))})
