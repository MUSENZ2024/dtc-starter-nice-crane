import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { renderRecoveryContent, recoverySubject, type AbandonedCartSnapshot } from "../../../lib/abandoned-cart-email"
import { sendTrackedEmail } from "../../../lib/send-tracked-email"
import { randomUUID } from "node:crypto"

export const testRecoveryFlowStep = createStep("test-recovery-flow", async ({ confirmation }: { confirmation: string }, { container }) => {
  if (confirmation !== "SEND RECOVERY TESTS") throw new MedusaError(MedusaError.Types.INVALID_DATA, "Type SEND RECOVERY TESTS to send to support@musenz.com.")
  const snapshot: AbandonedCartSnapshot = {
    cart_id: "cart_preview_only", email: "support@musenz.com", customer_name: "MUSE test", segment: "first_time", checkout_stage: "checkout", currency_code: "nzd", total: 0, item_count: 1,
    free_shipping_qualified: false, free_shipping_remaining: 0, updated_at: new Date().toISOString(),
    items: [{ id: "preview", title: "Recovery test — not a customer cart", variantTitle: "Preview only", quantity: 1, unitPrice: 0, thumbnail: null }],
    recovery_assignment: { version: 2, timing_minutes: 30, offer_framing: "explicit", experiment_id: "recovery-v2-factorial" },
    recovery_offer: null, unsubscribe_url: "https://musenz.com/marketing/unsubscribe?preview=1",
  }
  const messages: { sequence: number; notification_id: string | null; expected_mime: string }[] = []
  for (const sequence of [1,2,3,4] as const) {
    const content = await renderRecoveryContent(snapshot, sequence, randomUUID())
    const result = await sendTrackedEmail(container, { to: "support@musenz.com", from: "Melissa | Customer Relations <support@musenz.com>", channel: "email", category: "abandoned_cart", is_test: true, content: { subject: `[TEST — preview only] ${recoverySubject(sequence, snapshot.cart_id)}`, ...content } })
    const notification = Array.isArray(result) ? result[0] : result
    messages.push({ sequence, notification_id: notification?.id || null, expected_mime: content.html ? "multipart/alternative" : "text/plain" })
  }
  return new StepResponse({ recipient: "support@musenz.com", messages, note: "Accepted by notification service, not proof of delivery or MIME preservation. No real offer issued; no customer cart used. Inspect delivered raw source and reply routing before activation." })
})
