import crypto from "node:crypto"
import { personalizeEmail } from "../../../lib/email-personalization"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { Modules } from "@medusajs/framework/utils"
import { MARKETING_MODULE } from "../../../modules/marketing"
import MarketingModuleService from "../../../modules/marketing/service"
import { prepareTrackedContent } from "../../../lib/marketing-tracking"
export type TrackedEmailInput = {
  idempotency_key?: string;
  to: string; from?: string; channel?: string; template?: string;
  content: { subject: string; html?: string; text?: string }; category?: string;
  recovery_id?: string; source_event_id?: string; campaign_id?: string; email_event_id?: string; tracking_token?: string; is_test?: boolean;
}
export const sendTrackedEmailStep = createStep("send-tracked-email", async (input: TrackedEmailInput, { container }) => {
  const service: MarketingModuleService = container.resolve(MARKETING_MODULE)
  let personalized = input.content
  if (input.category !== "owner_alert" && !input.is_test) {
    // Resolve at send time so queued messages also use the latest signup name.
    try {
      const [subscriber] = await service.listMarketingSubscribers({ email_normalized: input.to.trim().toLowerCase() }, { take: 1 })
      personalized = personalizeEmail(input.content, subscriber?.first_name)
    } catch {
      // A profile lookup must not stop order confirmations or other customer mail.
      personalized = personalizeEmail(input.content)
    }
  }
  const token = crypto.randomBytes(32).toString("base64url")
  const message = await service.createEmailMessages({ email: input.to.trim().toLowerCase(), subject: personalized.subject, category: input.category || "transactional", campaign_id: input.campaign_id || null, email_event_id: input.email_event_id || null, recovery_id: input.recovery_id || null, source_event_id: input.source_event_id || null, tracking_token: token, is_test: Boolean(input.is_test), status: "sending" })
  try {
    const content = prepareTrackedContent(personalized, token, input.campaign_id || input.category || "transactional")
    const result = await container.resolve(Modules.NOTIFICATION).createNotifications({ ...(input.idempotency_key ? { idempotency_key: input.idempotency_key } : {}), to: input.to, from: input.from, channel: "email", ...(input.template ? { template: input.template } : {}), content })
    const notification = Array.isArray(result) ? result[0] : result
    await service.updateEmailMessages({ id: message.id, status: "sent", sent_at: new Date(), provider_id: notification?.id || null })
    return new StepResponse(result)
  } catch (error) {
    await service.updateEmailMessages({ id: message.id, status: "failed", error: (error instanceof Error ? error.message : "Email sending failed").slice(0, 500) })
    throw error
  }
})
