import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { MARKETING_MODULE } from "../../../../modules/marketing"
import MarketingModuleService from "../../../../modules/marketing/service"
import { buildCampaignDetailReport } from "../../../../lib/campaign-detail-report"
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const service: MarketingModuleService = req.scope.resolve(MARKETING_MODULE)
  const requested=typeof req.query.ids==="string"?req.query.ids.split(","):[]
  if(requested.length>10 || requested.some(id=>!/^[-\w]{1,100}$/.test(id)))return res.status(400).json({message:"Choose up to 10 valid campaigns."})
  const campaigns=await service.listMarketingCampaigns(requested.length?{id:requested}:{},{take:10,order:{created_at:"DESC"}})
  const rows=await Promise.all(campaigns.map(async campaign=>{
    const [messages,interactions,events,attributions]=await Promise.all([
      service.listEmailMessages({campaign_id:campaign.id},{take:100000}),service.listEmailInteractions({campaign_id:campaign.id},{take:100000}),
      service.listMarketingEmailEvents({campaign_id:campaign.id},{take:100000}),service.listMarketingAttributionEvents({campaign_id:campaign.id},{take:100000})])
    const report=buildCampaignDetailReport({campaign,messages,interactions,events,attributions,recipients:[],legacy:!messages.length})
    return {campaign:report.campaign,summary:report.summary,coverage:report.coverage,truncated:[messages,interactions,events,attributions].some(rows=>rows.length>=100000)}
  }))
  res.setHeader("Cache-Control","no-store")
  res.json({campaigns:rows,limit:10,note:"Latest 10 campaigns by creation date unless selected. Lifetime campaign metrics; rates retain each campaign's stated denominator.",generated_at:new Date().toISOString()})
}
