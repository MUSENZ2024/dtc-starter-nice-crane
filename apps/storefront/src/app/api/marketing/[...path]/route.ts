import { hasDashboardSession } from "../../../../lib/dashboard-session"
import { legacyCampaignReport } from "../../../../lib/marketing-legacy-report"
import { marketingRead, clearMarketingReadCache, type MarketingRead } from "../../../../lib/marketing-upstream"
import { EMAIL_FLOW_CATALOG, classifyEmailArea } from "../../../../lib/email-flow-catalog"
import { NextRequest, NextResponse } from "next/server"
import { timingSafeEqual } from "node:crypto"
const reads=/^(reporting-health|campaign-comparison|dashboard|welcome-templates|activity(?:\/[\w-]+)?|flow-catalog|messages|control|campaigns|segments|automations|email-activity|subscribers|subscribers\/export|recovery(?:\/[\w-]+(?:\/emails\/[\w-]+\/preview)?)?|campaigns\/[\w-]+(?:\/(preview|audience-preview|report))?)$/
const writes=/^(control|recovery-config|recovery\/[\w-]+\/manage|automations\/[\w-]+|campaigns|campaigns\/[\w-]+(?:\/(schedule|test-send|manage))?)$/
const safeHeaders={"Cache-Control":"no-store","X-Robots-Tag":"noindex, nofollow"}
const json=(data:unknown,status=200)=>NextResponse.json(data,{status,headers:safeHeaders})
const parsed=(r:MarketingRead)=>JSON.parse(r.body)
export async function GET(request:NextRequest,context:{params:Promise<{path:string[]}>}){return proxy(request,context)}
export async function POST(request:NextRequest,context:{params:Promise<{path:string[]}>}){return proxy(request,context)}
async function proxy(request:NextRequest,context:{params:Promise<{path:string[]}>}){
 const password=process.env.MUSE_MARKETING_GATE_PASSWORD,key=process.env.MUSE_MARKETING_MEDUSA_KEY
 if(!password||!key)return json({message:"Marketing credentials are not configured."},503)
 const actual=Buffer.from(request.headers.get("x-gate-token")||""),expected=Buffer.from(password)
 if(!(actual.length===expected.length&&timingSafeEqual(actual,expected))&&!(request.headers.get("x-gate-token")==="medusa-session"&&hasDashboardSession(request,"marketing")))return json({message:"Incorrect marketing password."},401)
 if(request.method==="POST"&&request.headers.get("origin")!==request.nextUrl.origin)return json({message:"Request origin rejected."},403)
 const path=(await context.params).path.join("/")
 if(!(request.method==="GET"?reads:writes).test(path))return json({message:"Unsupported marketing action."},404)
 const force=request.headers.get("x-muse-refresh")==="1"
 const read=(url:string)=>marketingRead(url,force)
 try{
  if(request.method==="POST"){
   const body=await request.text();if(Buffer.byteLength(body)>300000)return json({message:"Request exceeds 300 KB."},413)
   const target=path==="recovery-config"?"/admin/marketing/recovery-config":path.startsWith("recovery/")?"/admin/marketing/"+path:"/admin/marketing/"+path
   const response=await fetch((process.env.MEDUSA_BACKEND_URL||process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL||"http://localhost:9000").replace(/\/$/, "")+target,{method:"POST",headers:{Authorization:`Basic ${Buffer.from(key+":").toString("base64")}`,"Content-Type":"application/json"},body,cache:"no-store",redirect:"manual",signal:AbortSignal.timeout(20000)})
   clearMarketingReadCache();return new NextResponse(await response.text(),{status:response.status,headers:{...safeHeaders,"Content-Type":response.headers.get("content-type")||"application/json"}})
  }
  if(path==="flow-catalog"){
   const results=await Promise.allSettled([read("/admin/marketing/automations"),read("/admin/marketing/recovery-config")])
   const native=results[0].status==="fulfilled"&&results[0].value.status===200?parsed(results[0].value):{flows:[]}
   const config=results[1].status==="fulfilled"&&results[1].value.status===200?parsed(results[1].value):null
   return json({catalog:EMAIL_FLOW_CATALOG,flows:native.flows||[],recovery:config,coverage:{catalog:"Source-registered email paths; existence does not prove recent delivery.",native_flows_available:results[0].status==="fulfilled"&&results[0].value.status===200,recovery_controls_available:Boolean(config)},retrieved_at:new Date().toISOString()})
  }
  if(path==="activity"){
   const params=new URLSearchParams(request.nextUrl.searchParams);const ledger=await read("/admin/marketing/messages?"+params)
   if(ledger.status===200)return json({...parsed(ledger),source:parsed(ledger).source||"tracking_ledger",retrieved_at:new Date(ledger.retrievedAt).toISOString(),stale:ledger.stale||false})
   if(ledger.status!==404)return json({message:"Unified email history could not be loaded. Retry shortly."},ledger.status)
   const limit=Math.min(100,Math.max(1,Number(params.get("limit"))||25)),offset=Math.max(0,Number(params.get("offset"))||0)
   const query=new URLSearchParams({channel:"email",limit:String(limit),offset:String(offset),fields:"id,to,channel,template,created_at,status,content,data,trigger_type,resource_id"})
   if(params.get("q"))query.set("q",params.get("q")!)
   const notifications=await read("/admin/notifications?"+query)
   if(notifications.status!==200)return json({message:"The connected server cannot expose central email history yet."},notifications.status)
   const data=parsed(notifications)
   const events=(data.notifications||[]).map((n:any)=>({id:n.id,category:classifyEmailArea(n.content?.subject||n.data?.subject||"",n.template||"",n.trigger_type||""),category_inferred:true,subject_snapshot:n.content?.subject||n.data?.subject||n.template||"Subject not retained by legacy sender",status:n.status==="success"?"sent":n.status==="failure"?"failed":n.status||"recorded",sent_at:n.status==="success"?n.created_at:null,scheduled_at:n.created_at,subscriber:{email:n.to},first_clicked_at:null,total_opens:null,total_clicks:null,last_error:null,preview_available:Boolean(n.content?.html),notification_id:n.id}))
   return json({events,count:data.count,limit,offset,summary:null,source:"notification_history",coverage:"All email-channel notification records from Medusa. Sent means notification accepted, not provider delivery. Legacy categories are inferred; open/click and delivery evidence is unavailable here.",retrieved_at:new Date(notifications.retrievedAt).toISOString(),stale:notifications.stale||false,filter_coverage:"Recipient search only; category, date and status filters apply to the loaded page on this older server."})
  }
  if(/^activity\/[\w-]+$/.test(path)){
   const tracked=await read("/admin/marketing/message-detail/"+path.split("/")[1]);if(tracked.status===200)return json(parsed(tracked));if(tracked.status!==404)return json({message:"Tracked email detail could not be loaded."},tracked.status)
   const result=await read("/admin/notifications/"+path.split("/")[1]+"?fields=id,to,template,status,content,created_at")
   if(result.status!==200)return json({message:"Email detail could not be retrieved."},result.status)
   const n=parsed(result).notification;return json({id:n.id,to:n.to,subject:n.content?.subject||n.data?.subject||n.template,status:n.status,created_at:n.created_at,html:n.content?.html||n.data?.html||null,text:n.content?.text||n.data?.text||null})
  }
  const upstreamPath=path.startsWith("recovery")?"/admin/abandoned-carts"+path.slice("recovery".length):"/admin/marketing/"+path
  const result=await read(upstreamPath+request.nextUrl.search)
  if(result.status===404&&/^campaigns\/[\w-]+\/report$/.test(path)){
   const id=path.split("/")[1];const [detail,list]=await Promise.all([read("/admin/marketing/campaigns/"+id),read("/admin/marketing/campaigns")])
   if(detail.status===200&&list.status===200){const d=parsed(detail),c=parsed(list).campaigns?.find((c:any)=>c.id===id)||d.campaign;return json(legacyCampaignReport(c,d))}
  }
  if(path.startsWith("recovery/")&&result.status===200&&result.type.includes("json")){
   const data=parsed(result)
   if(data.events)data.events=data.events.map(({tracking_token, ...event}:any)=>event)
   return json({...data,retrieved_at:new Date(result.retrievedAt).toISOString(),stale:result.stale||false})
  }
  if(result.status>=400){let message;try{message=parsed(result).message}catch{}return json({message:message||`Medusa returned HTTP ${result.status}. Please retry.`},result.status)}
  return new NextResponse(result.body,{status:result.status,headers:{...safeHeaders,"Content-Type":result.type,"X-Muse-Retrieved-At":new Date(result.retrievedAt).toISOString(),...(result.stale?{"X-Muse-Stale":"1"}:{}),...(result.type.includes("text/html")?{"Content-Security-Policy":"sandbox; default-src 'none'; img-src https: data:; style-src 'unsafe-inline' https:; font-src https:"}:{}),...(result.type.includes("csv")?{"Content-Disposition":'attachment; filename="muse-export.csv"'}:{})}})
 }catch(error){
  const failure=error as Error & {cause?:{code?:string}}
  console.error("Marketing upstream request failed", {name:failure.name,code:failure.cause?.code,message:failure.message})
  const timedOut=failure.name==="TimeoutError"||failure.name==="AbortError"
  return json({message:timedOut?"Medusa did not respond within 20 seconds. Please retry.":"The marketing server connection failed. Please retry shortly.",code:timedOut?"UPSTREAM_TIMEOUT":"UPSTREAM_CONNECTION_FAILED"},502)
 }
}
