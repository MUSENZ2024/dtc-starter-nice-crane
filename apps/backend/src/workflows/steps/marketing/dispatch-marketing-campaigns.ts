import { createMarketingToken } from "../../../lib/marketing-consent"
import { sendTrackedEmail } from "../../../lib/send-tracked-email"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"
import { MARKETING_MODULE } from "../../../modules/marketing"
import MarketingModuleService from "../../../modules/marketing/service"
import { aucklandBoundary, aucklandDateKey } from "../../../lib/marketing-reporting"
import { renderCampaignEmail, type CampaignBlock } from "../../../lib/marketing-campaign-email"

export const dispatchMarketingCampaignsStep = createStep("dispatch-marketing-campaigns", async (_input: Record<string, never>, { container }) => {
  const service: MarketingModuleService = container.resolve(MARKETING_MODULE)
  const logger = container.resolve("logger")
  const [control] = await service.listMarketingControls({ key: "global" }, { take: 1 })
  if (control?.global_pause) return new StepResponse({ paused: true, sent: 0, failed: 0 })
  const now = new Date()
  const todaySent = (await service.listMarketingEmailEvents({ status: ["sent", "delivered", "opened", "clicked"], sent_at: { $gte: aucklandBoundary(aucklandDateKey(now)) } }, { take: 100000 })).length
  let capacity = Math.max(0, (control?.daily_dispatch_cap || 1350) - todaySent)
  if (!capacity) return new StepResponse({ paused: false, sent: 0, failed: 0, cap_reached: true })
  const campaigns = await service.listMarketingCampaigns({ status: ["scheduled", "sending"], scheduled_at: { $lte: now }, confirmed_at: { $ne: null } }, { take: 20, order: { scheduled_at: "ASC" } })
  let sent = 0, failed = 0
  for (const campaign of campaigns) {
    if (campaign.status === "scheduled") await service.updateMarketingCampaigns({ id: campaign.id, status: "sending", started_at: now })
    const recipients = await service.listMarketingCampaignRecipients({ campaign_id: campaign.id, status: "scheduled" }, { take: Math.min(capacity, 100), relations: ["subscriber"] })
    for (const recipient of recipients) {
      if (!capacity) break
      const [event] = await service.listMarketingEmailEvents({ campaign_id: campaign.id, subscriber_id: recipient.subscriber_id, status: "scheduled" }, { take: 1 })
      if (!event) { await service.updateMarketingCampaignRecipients({ id: recipient.id, status: "failed", exclusion_reason: "missing_email_event" }); failed++; continue }
      try {
        const subscriber = await service.retrieveMarketingSubscriber(recipient.subscriber_id)
        if (subscriber.status !== "subscribed") {
          await service.updateMarketingCampaignRecipients({ id: recipient.id, status: "excluded", exclusion_reason: "no_active_consent" })
          await service.updateMarketingEmailEvents({ id: event.id, status: "cancelled", cancelled_at: new Date(), last_error: "no_active_consent" })
          continue
        }
        const [latestControl] = await service.listMarketingControls({ key: "global" }, { take: 1 })
        const latestCampaign = await service.retrieveMarketingCampaign(campaign.id)
        if (latestControl?.global_pause || !["scheduled", "sending"].includes(latestCampaign.status)) break
        await service.updateMarketingEmailEvents({ id: event.id, status: "sending", send_started_at: new Date(), attempt_count: event.attempt_count + 1 })
        const html = await renderCampaignEmail({ subject: campaign.subject, previewText: campaign.preview_text, blocks: (campaign.content.blocks || []) as CampaignBlock[], unsubscribeUrl: `${process.env.STOREFRONT_URL || "https://musenz.com"}/marketing/unsubscribe?token=${encodeURIComponent(createMarketingToken(recipient.subscriber_id))}`, utmCampaign: campaign.utm_campaign, templateKey: campaign.template_key })
        const notifications = await sendTrackedEmail(container, { category: "campaign", campaign_id: campaign.id, email_event_id: event.id, tracking_token: event.tracking_token, to: recipient.email, from: process.env.MUSE_EMAIL_FROM || "MUSE NZ <orders@musenz.com>", channel: "email", content: { subject: campaign.subject, html } })
        const notification = Array.isArray(notifications) ? notifications[0] : notifications
        await service.updateMarketingEmailEvents({ id: event.id, status: "sent", sent_at: new Date(), provider_notification_id: notification?.id || null })
        await service.updateMarketingCampaignRecipients({ id: recipient.id, status: "sent", email_event_id: event.id })
        sent++; capacity--
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error)
        await service.updateMarketingEmailEvents({ id: event.id, status: "failed", failed_at: new Date(), last_error: message })
        await service.updateMarketingCampaignRecipients({ id: recipient.id, status: "failed", exclusion_reason: "send_failed" })
        logger.error(`Campaign ${campaign.id} recipient ${recipient.id} failed: ${message}`); failed++
      }
    }
    const remaining = await service.listMarketingCampaignRecipients({ campaign_id: campaign.id, status: "scheduled" }, { take: 1 })
    if (!remaining.length) await service.updateMarketingCampaigns({ id: campaign.id, status: failed ? "failed" : "sent", completed_at: new Date() })
  }
  return new StepResponse({ paused: false, sent, failed })
})
