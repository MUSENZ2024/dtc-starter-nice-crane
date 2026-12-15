import { Text } from "./OrderEmailDesign"
import { CartRecoveryEmailLayout, cartText } from "./CartRecoveryEmailLayout"
import { colors, formatMoney } from "./order-email-theme"
import type { AbandonedCartTemplateProps } from "./AbandonedCartTemplate"

export function AbandonedCartUrgencyTemplate({ customerName, recoveryUrl, items, freeShippingQualified, freeShippingRemaining, currencyCode }: AbandonedCartTemplateProps) {
  return <CartRecoveryEmailLayout preview="Your MUSE selection is still available, but stock is not reserved." label="FINAL REMINDER" heading="Your cart won’t stay available forever." recoveryUrl={recoveryUrl} actionLabel="Complete your order" intro={<>Hi {customerName}, your {items.length === 1 ? "item is" : `${items.length} items are`} still in your cart. Stock isn’t reserved until checkout, so finish your order before your size sells out.</>}>
    <Text style={{ ...cartText, fontWeight: 600, textAlign: "center", margin: "0 0 24px" }}>{freeShippingQualified ? "You’ve unlocked free NZ delivery." : `${formatMoney(freeShippingRemaining, currencyCode)} away from free NZ delivery.`}</Text>
    <Text style={{ ...cartText, color: colors.muted, fontSize: "14px", lineHeight: "21px", textAlign: "center", margin: "0 0 24px" }}>No discount added — simply the last reminder for this cart.</Text>
  </CartRecoveryEmailLayout>
}
