import { emailReportingMetrics } from "../../../../lib/email-reporting-metrics"
import { AuthenticatedMedusaRequest,MedusaResponse } from "@medusajs/framework/http"
import { MARKETING_MODULE } from "../../../../modules/marketing"
import MarketingModuleService from "../../../../modules/marketing/service"
import { boundedInt } from "../../../../lib/marketing-admin"
import { reportingRange } from "../../../../lib/marketing-reporting"
export async function GET(req:AuthenticatedMedusaRequest,res:MedusaResponse){
 const service:MarketingModuleService=req.scope.resolve(MARKETING_MODULE),notifications=req.scope.resolve("notification")
 const limit=Math.max(1,boundedInt(req.query.limit,25,100)),offset=boundedInt(req.query.offset,0,100000)
 const from=typeof req.query.from==="string"?req.query.from:undefined,to=typeof req.query.to==="string"?req.query.to:undefined
 const range=reportingRange(from,to),created_at={$gte:range.start,$lte:range.end}
 const base:any={channel:"email",created_at}
 if(typeof req.query.q==="string"&&req.query.q.trim())base.to={$like:`%${req.query.q.trim().toLowerCase()}%`}
 const category=typeof req.query.category==="string"?req.query.category:""
 const requestedStatus=typeof req.query.status==="string"?req.query.status:""
 const messageFilters:any={is_test:false,created_at,...(category?{category}:{})}
 if(req.query.q)messageFilters.email=base.to
 if(requestedStatus)messageFilters.status=requestedStatus
 let messages:any[]=[],rows:any[]=[],count=0,summary:any=null
 if(category||["delivered","bounced","complained","sending"].includes(requestedStatus)){
  ;[messages,count]=await service.listAndCountEmailMessages(messageFilters,{take:limit,skip:offset,order:{created_at:"DESC"}})
  rows=messages.map(m=>({id:m.id,subject_snapshot:m.subject,category:m.category,status:m.status,subscriber:{email:m.email},sent_at:m.sent_at,scheduled_at:m.created_at,last_error:m.error,notification_id:m.provider_id}))
 }else{
  const filters={...base,...(requestedStatus?{status:requestedStatus==="sent"?"success":requestedStatus==="failed"?"failure":requestedStatus}:{})}
  const [result,total]=await notifications.listAndCountNotifications(filters,{take:limit,skip:offset,order:{created_at:"DESC"}})
  count=total;messages=result.length?await service.listEmailMessages({provider_id:result.map((n:any)=>n.id)},{take:limit}):[]
  rows=result.map((n:any)=>{const m=messages.find(m=>m.provider_id===n.id);return {id:m?.id||n.id,notification_id:n.id,category:m?.category||"unclassified",subject_snapshot:m?.subject||n.content?.subject||n.data?.subject||n.template||"Subject not retained by legacy sender",status:m?.status||(n.status==="success"?"sent":n.status==="failure"?"failed":n.status),subscriber:{email:n.to},sent_at:m?.sent_at||(n.status==="success"?n.created_at:null),scheduled_at:n.created_at,last_error:m?.error||null,legacy:!m}})
  const [[,sent],[,failed]]=await Promise.all([notifications.listAndCountNotifications({...base,status:"success"},{take:1}),notifications.listAndCountNotifications({...base,status:"failure"},{take:1})])
  summary={sent,failed,delivery_rate:null,open_rate:null,click_rate:null,scope:"All email notification records in the selected date range. Provider rates are unavailable while historical tracking coverage is incomplete."}
 }
 // Aggregate tracked metrics over the selected filter, not just the visible page.
 const [aggregateMessages,trackedCount]=await service.listAndCountEmailMessages(messageFilters,{take:100000})
 const aggregateInteractions=aggregateMessages.length?await service.listEmailInteractions({message_id:aggregateMessages.map(m=>m.id)},{take:100000}):[]
 const trackedSummary=emailReportingMetrics(aggregateMessages,aggregateInteractions)
 const aggregateComplete=trackedCount<=100000 && aggregateInteractions.length<100000
 const trackedOnly=Boolean(category||["delivered","bounced","complained","sending"].includes(requestedStatus))
 if(trackedOnly)summary={...trackedSummary,scope:"Tracked production emails matching the selected filters. Tests excluded."}
 else if(summary && aggregateComplete && trackedCount===count)summary={...summary,...trackedSummary,scope:"Tracked production emails matching the selected filters. Tests excluded."}
 const interactions=messages.length?await service.listEmailInteractions({message_id:messages.map(m=>m.id)},{take:100000,order:{occurred_at:"ASC"}}):[]
 res.setHeader("Cache-Control","no-store")
 res.json({events:rows.map(row=>{const message=messages.find(m=>m.id===row.id||m.provider_id===row.notification_id);const mine=message?interactions.filter(i=>i.message_id===message.id):[];return {...row,first_clicked_at:mine.find(i=>i.kind==="click")?.occurred_at||null,total_opens:message?mine.filter(i=>i.kind==="open").length:null,total_clicks:message?mine.filter(i=>i.kind==="click").length:null}}),count,limit,offset,summary,tracked_summary:{...trackedSummary,tracked_messages:trackedCount,truncated:!aggregateComplete,scope:"Tracked production emails matching filters; excludes legacy sends and tests."},source:"unified_history",retrieved_at:new Date().toISOString(),coverage:"Central Medusa email history enriched with the tracking ledger. Legacy subjects, categories and engagement may not have been retained. Category and provider-status filters select tracked messages only."})
}
