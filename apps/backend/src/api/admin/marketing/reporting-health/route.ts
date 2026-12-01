import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MARKETING_MODULE } from "../../../../modules/marketing"
import MarketingModuleService from "../../../../modules/marketing/service"
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service: MarketingModuleService = req.scope.resolve(MARKETING_MODULE)
  const kinds = ["open", "click", "delivered", "bounced", "complained", "unsubscribed"] as const
  const results = await Promise.all(kinds.map(kind => service.listAndCountEmailInteractions({kind}, {take:1,order:{occurred_at:"DESC"}})))
  const [,tracked] = await service.listAndCountEmailMessages({is_test:false},{take:1})
  const [tests,testCount] = await service.listAndCountEmailMessages({is_test:true},{take:1,order:{created_at:"DESC"}})
  res.setHeader("Cache-Control", "no-store")
  res.json({tracked_messages:tracked,test_messages:testCount,last_test_at:tests[0]?.sent_at||null,
    tracking_configured:Boolean(process.env.MEDUSA_BACKEND_URL && (process.env.MARKETING_TOKEN_SECRET || process.env.JWT_SECRET)),
    provider_ingestion_configured:Boolean(process.env.MUSE_EMAIL_EVENT_SECRET),
    provider_connected:results.slice(2,5).some(([,count])=>count>0),
    events:kinds.map((kind,index)=>({kind,count:results[index][1],last_received_at:results[index][0][0]?.occurred_at||null})),
    attribution:{click_days:7,open_days:1,promotion_priority:true,currency:"nzd",basis:"Recorded email engagement matched to the ordering subscriber. Orders are deduplicated by order id."},
    limitations:["Medusa Cloud delivery events require a supported provider relay; configuring a secret alone does not connect a provider.","Open and click events may include privacy proxies and security scanners.","Country and named email-client data are not currently collected."],generated_at:new Date().toISOString()})
}
