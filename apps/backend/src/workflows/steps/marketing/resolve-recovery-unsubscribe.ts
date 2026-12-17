import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { ABANDONED_CART_MODULE } from "../../../modules/abandoned-cart"
import type AbandonedCartModuleService from "../../../modules/abandoned-cart/service"
import { MARKETING_MODULE } from "../../../modules/marketing"
import type MarketingModuleService from "../../../modules/marketing/service"
// A signed recovery unsubscribe token can opt out a cart-only recipient without
// requiring newsletter enrollment or inventing an opt-in event.
export const resolveRecoveryUnsubscribeStep = createStep("resolve-recovery-unsubscribe", async ({ tracking_token }: { tracking_token: string }, { container }) => {
  const carts: AbandonedCartModuleService = container.resolve(ABANDONED_CART_MODULE)
  const marketing: MarketingModuleService = container.resolve(MARKETING_MODULE)
  const [event] = await carts.listAbandonedCartEmailEvents({ tracking_token }, { take: 1 })
  if (!event || event.status !== "sent") throw new MedusaError(MedusaError.Types.NOT_FOUND, "Unsubscribe link was not found")
  const campaign = await carts.retrieveAbandonedCartCampaign(event.campaign_id)
  const email = campaign.email.trim().toLowerCase()
  const [existing] = await marketing.listMarketingSubscribers({ email_normalized: email }, { take: 1 })
  if (existing) return new StepResponse({ subscriber_id: existing.id }, { created: false, id: existing.id })
  const profile = await marketing.createMarketingSubscribers({ email, email_normalized: email, status: "pending", source_first: "campaign_landing_page", source_latest: "campaign_landing_page", metadata: { created_for: "recovery_unsubscribe", never_opted_in: true } })
  return new StepResponse({ subscriber_id: profile.id }, { created: true, id: profile.id })
}, async (data, { container }) => {
  if (data?.created) await (container.resolve(MARKETING_MODULE) as MarketingModuleService).deleteMarketingSubscribers(data.id)
})
