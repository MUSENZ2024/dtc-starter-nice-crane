import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MARKETING_MODULE } from "../../../../../../modules/marketing"
import MarketingModuleService from "../../../../../../modules/marketing/service"
import { buildCampaignDetailReport } from "../../../../../../lib/campaign-detail-report"
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service: MarketingModuleService = req.scope.resolve(MARKETING_MODULE)
  const id=req.params.id
  const [campaign,messages,interactions,recipients,events,attributions]=await Promise.all([
    service.retrieveMarketingCampaign(id),service.listEmailMessages({campaign_id:id},{take:100000}),service.listEmailInteractions({campaign_id:id},{take:100000}),service.listMarketingCampaignRecipients({campaign_id:id},{take:100000}),service.listMarketingEmailEvents({campaign_id:id},{take:100000,relations:["subscriber"]}),service.listMarketingAttributionEvents({campaign_id:id},{take:100000,relations:["subscriber"]}),
  ])
  res.setHeader("Cache-Control","no-store")
  res.json(buildCampaignDetailReport({campaign,messages,interactions,recipients,events,attributions,legacy:!messages.length}))
}
