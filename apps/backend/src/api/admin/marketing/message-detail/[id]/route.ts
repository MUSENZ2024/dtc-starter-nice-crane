import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MARKETING_MODULE } from "../../../../../modules/marketing"
import MarketingModuleService from "../../../../../modules/marketing/service"
export async function GET(req:AuthenticatedMedusaRequest,res:MedusaResponse){
 const service:MarketingModuleService=req.scope.resolve(MARKETING_MODULE)
 const [message]=await service.listEmailMessages({provider_id:req.params.id},{take:1})
 if(!message)return res.status(404).json({message:"This notification has no tracking ledger record."})
 const [interactions,count]=await service.listAndCountEmailInteractions({message_id:message.id},{take:500,order:{occurred_at:"DESC"}})
 const event=message.email_event_id?await service.retrieveMarketingEmailEvent(message.email_event_id).catch(()=>null):null
 const conversions=event?await service.listMarketingAttributionEvents({email_event_id:event.id},{take:1000}):[]
 res.setHeader("Cache-Control","no-store")
 res.json({id:message.id,to:message.email,subject:message.subject,category:message.category,status:message.status,is_test:message.is_test,campaign_id:message.campaign_id,created_at:message.created_at,sent_at:message.sent_at,delivered_at:message.delivered_at,bounced_at:message.bounced_at,complained_at:message.complained_at,error:message.error,
  interactions:interactions.map(i=>({kind:i.kind,occurred_at:i.occurred_at,destination:i.destination,device:i.device,source:i.source})),interaction_count:count,truncated:count>500,
  conversions:conversions.map(a=>({order_id:a.order_id,amount:a.amount,currency:a.currency_code,rule:a.event_type,occurred_at:a.occurred_at})),
  note:"Up to 500 recent events. A recorded send does not prove delivery. Proxy and scanner activity may be present."})
}
