import { Section, Text } from "./OrderEmailDesign"
import { CartRecoveryAction, CartRecoveryEmailLayout, cartText } from "./CartRecoveryEmailLayout"
import { colors, formatMoney } from "./order-email-theme"
import type { AbandonedCartTemplateProps } from "./AbandonedCartTemplate"

export function AbandonedCartPersonalTemplate({ customerName, recoveryUrl, segment, freeShippingQualified, freeShippingRemaining, currencyCode }: AbandonedCartTemplateProps) {
  return <CartRecoveryEmailLayout preview="Did you need help finishing your MUSE order?" label="A HAND WITH YOUR CART" heading="Need a hand?" recoveryUrl={recoveryUrl} actionLabel="Return to your cart">
    <Section style={{ borderTop: `1px solid ${colors.border}`, padding: "24px 0" }}>
      <Text style={{ ...cartText, margin: "0 0 16px" }}>Hey {customerName},</Text>
      <Text style={{ ...cartText, margin: "0 0 16px" }}>I noticed you didn’t finish checking out. If you had a question about sizing, delivery or one of the products, reply to this email and we’ll help.</Text>
      {segment === "first_time" ? <Text style={{ ...cartText, margin: "0 0 16px" }}>MUSE orders include tracked delivery, and eligible items can be returned within 30 days.</Text> : null}
      <Text style={{ ...cartText, margin: "0 0 16px" }}>{freeShippingQualified ? "Your cart already qualifies for free NZ delivery." : `You’re ${formatMoney(freeShippingRemaining, currencyCode)} away from free NZ delivery.`}</Text>
      <CartRecoveryAction href={recoveryUrl} label="Return to your cart" />
      <Text style={{ ...cartText, margin: "0 0 16px" }}>MUSE NZ</Text>
    </Section>
  </CartRecoveryEmailLayout>
}
