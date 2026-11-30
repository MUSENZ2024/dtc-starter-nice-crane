import crypto from "node:crypto"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MARKETING_MODULE } from "../../../modules/marketing"
import MarketingModuleService from "../../../modules/marketing/service"
export type EngagementInput = { token: string; kind: "open" | "click"; destination?: string; device?: string }
export const recordMarketingEngagementStep = createStep("record-marketing-engagement", async (input: EngagementInput, { container }) => {
  const service: MarketingModuleService = container.resolve(MARKETING_MODULE)
  const [message] = await service.listEmailMessages({ tracking_token: input.token }, { take: 1 })
  let eventId = message?.email_event_id
  if (message) {
    if (!["sending", "sent", "delivered"].includes(message.status)) return new StepResponse({ recorded: false })
    await service.createEmailInteractions({ message_id: message.id, campaign_id: message.campaign_id, kind: input.kind, destination: input.destination || null, occurred_at: new Date(), device: input.device || "unknown", country: null, source: "tracking", deduplication_key: crypto.randomUUID() })
  } else {
    const [legacy] = await service.listMarketingEmailEvents({ tracking_token: input.token }, { take: 1 })
    eventId = legacy?.id
  }
  if (eventId) {
    const event = await service.retrieveMarketingEmailEvent(eventId)
    const field = input.kind === "click" ? "first_clicked_at" : "first_opened_at"
    if (!event[field]) await service.updateMarketingEmailEvents({ id: event.id, [field]: new Date() })
  }
  return new StepResponse({ recorded: Boolean(message || eventId) })
})
