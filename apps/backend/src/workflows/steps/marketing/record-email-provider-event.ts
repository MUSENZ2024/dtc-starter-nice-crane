import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MARKETING_MODULE } from "../../../modules/marketing"
import MarketingModuleService from "../../../modules/marketing/service"
export type ProviderEventInput={event_id:string;message_id:string;kind:"delivered"|"bounced"|"complained";occurred_at:string}
export const recordEmailProviderEventStep=createStep("record-email-provider-event",async(input:ProviderEventInput,{container})=>{
 const service:MarketingModuleService=container.resolve(MARKETING_MODULE)
 const message=await service.retrieveEmailMessage(input.message_id)
 const key=`provider:${input.event_id}`
 const [existing]=await service.listEmailInteractions({deduplication_key:key},{take:1})
 if(existing)return new StepResponse({recorded:false,duplicate:true})
 await service.createEmailInteractions({message_id:message.id,campaign_id:message.campaign_id,kind:input.kind,occurred_at:new Date(input.occurred_at),source:"provider",deduplication_key:key})
 const field=input.kind==="delivered"?"delivered_at":input.kind==="bounced"?"bounced_at":"complained_at"
 const status=message.complained_at?"complained":input.kind==="complained"?"complained":message.bounced_at?"bounced":input.kind
 await service.updateEmailMessages({id:message.id,[field]:message[field]||new Date(input.occurred_at),status})
 if(input.kind!=="delivered"){
  const [subscriber]=await service.listMarketingSubscribers({email_normalized:message.email},{take:1})
  if(subscriber)await service.updateMarketingSubscribers({id:subscriber.id,status:"suppressed",suppression_reason:`provider_${input.kind}`})
 }
 if(message.email_event_id)await service.updateMarketingEmailEvents({id:message.email_event_id,status,...(input.kind==="delivered"?{delivered_at:new Date(input.occurred_at)}:{})})
 return new StepResponse({recorded:true})
})
