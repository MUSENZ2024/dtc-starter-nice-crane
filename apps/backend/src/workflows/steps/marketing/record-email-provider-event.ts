import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MARKETING_MODULE } from "../../../modules/marketing"
import MarketingModuleService from "../../../modules/marketing/service"
import { reconcileProviderEvent, type ProviderEvent } from "../../../lib/email-provider-events"
export type ProviderEventInput=ProviderEvent
export const recordEmailProviderEventStep=createStep("record-email-provider-event",async(input:ProviderEventInput,{container})=>{
 const service:MarketingModuleService=container.resolve(MARKETING_MODULE)
 return new StepResponse(await reconcileProviderEvent(service,input))
})
