import { providerStatus } from "./email-reporting-metrics"
export type ProviderEvent = { event_id:string; message_id?:string; notification_id?:string; kind:"delivered"|"bounced"|"complained"; occurred_at:string }
// Reconciliation is replayable: a retry after a partial database failure repairs the state.
export async function reconcileProviderEvent(service:any,input:ProviderEvent){
 const message=input.message_id?await service.retrieveEmailMessage(input.message_id):(await service.listEmailMessages({provider_id:input.notification_id},{take:2}))[0]
 if(!message)throw new Error("No tracked email matches this notification. Retry after the send has been recorded.")
 const key=`provider:${input.event_id}`
 const [existing]=await service.listEmailInteractions({deduplication_key:key},{take:1})
 if(existing && (existing.message_id!==message.id || existing.kind!==input.kind))throw new Error("Provider event id conflicts with a previously recorded event")
 if(!existing)await service.createEmailInteractions({message_id:message.id,campaign_id:message.campaign_id,kind:input.kind,occurred_at:new Date(input.occurred_at),source:"provider",deduplication_key:key})
 const field=input.kind==="delivered"?"delivered_at":input.kind==="bounced"?"bounced_at":"complained_at"
 const status=providerStatus(message,input.kind)
 await service.updateEmailMessages({id:message.id,[field]:message[field]||new Date(input.occurred_at),status})
 if(input.kind!=="delivered"){
   const [subscriber]=await service.listMarketingSubscribers({email_normalized:message.email},{take:1})
   if(subscriber)await service.updateMarketingSubscribers({id:subscriber.id,status:"suppressed",suppression_reason:`provider_${status}`})
 }
 if(message.email_event_id)await service.updateMarketingEmailEvents({id:message.email_event_id,status,...(input.kind==="delivered"?{delivered_at:message.delivered_at||new Date(input.occurred_at)}:{})})
 return {recorded:!existing,duplicate:Boolean(existing)}
}
