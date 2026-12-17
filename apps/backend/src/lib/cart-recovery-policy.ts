import { createHash } from "node:crypto"

export type RecoveryAssignment = { version: 2; timing_minutes: 30 | 60; offer_framing: "mystery" | "explicit"; experiment_id: "recovery-v2-factorial" }
export function assignRecovery(email: string): RecoveryAssignment {
  const digest = createHash("sha256").update(`recovery-v2:${email.trim().toLowerCase()}`).digest()
  return { version: 2, timing_minutes: digest[0] % 2 ? 60 : 30, offer_framing: digest[1] % 2 ? "explicit" : "mystery", experiment_id: "recovery-v2-factorial" }
}
export const RECOVERY_STEPS = [
  { sequence: 1, delay_hours: 0, subject: "Your order is ready to ship" },
  { sequence: 2, delay_hours: 24, subject: "Re: cart #{{cart_reference}}" },
  { sequence: 3, delay_hours: 48, subject: "Order status: incomplete" },
  { sequence: 4, delay_hours: 72, subject: "Should we keep this open?" },
]
export const cartReference = (id: string) => id.replace(/^cart_/, "").slice(-8).toUpperCase()
export function nextCheckoutStep(cart: any): "contact" | "shipping" | "delivery" | "payment" {
  if (!cart.email) return "contact"
  const a = cart.shipping_address
  if (!a?.first_name || !a?.last_name || !a?.address_1 || !a?.city || !a?.postal_code || !a?.country_code) return "shipping"
  if (!cart.shipping_methods?.length) return "delivery"
  return "payment"
}
