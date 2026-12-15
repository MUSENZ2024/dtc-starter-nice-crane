import { Column, Heading, Img, Row, Section, Text } from "./OrderEmailDesign"
import { CartRecoveryAction, CartRecoveryEmailLayout, cartSectionTitle, cartText } from "./CartRecoveryEmailLayout"
import { colors, FONT_STACK, formatMoney } from "./order-email-theme"

export type AbandonedCartEmailItem = {
  id: string; title: string; variantTitle?: string | null; quantity: number;
  unitPrice: number; thumbnail?: string | null;
}
export type AbandonedCartTemplateProps = {
  customerName: string; currencyCode: string; items: AbandonedCartEmailItem[];
  recoveryUrl: string; segment: "first_time" | "returning";
  freeShippingQualified: boolean; freeShippingRemaining: number;
}

export function AbandonedCartTemplate({ customerName, currencyCode, items, recoveryUrl, segment, freeShippingQualified, freeShippingRemaining }: AbandonedCartTemplateProps) {
  const subtotal = items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  return <CartRecoveryEmailLayout preview="Your MUSE cart is saved and ready when you are." label="YOUR CART IS SAVED" heading="Still thinking it over?" recoveryUrl={recoveryUrl} actionLabel="Return to your cart" intro={<>Hi {customerName}, the pieces you picked are still in your cart. {segment === "first_time"
    ? "Shop with confidence — every order includes tracked delivery and eligible items have 30-day returns."
    : "Your previous MUSE details make it quick to pick up where you left off."}</>}>
    <Section style={{ backgroundColor: colors.blueSoft, padding: "20px", textAlign: "center", marginBottom: "24px" }} bgcolor={colors.blueSoft}>
      <Text style={{ ...cartText, fontWeight: 600, margin: "0 0 8px" }}>{freeShippingQualified ? "You’ve unlocked free NZ delivery." : `${formatMoney(freeShippingRemaining, currencyCode)} away from free NZ delivery.`}</Text>
      <Text style={{ ...cartText, color: colors.muted, fontSize: "14px", lineHeight: "21px", margin: 0 }}>Tracked delivery on every MUSE order.</Text>
    </Section>
    <Section style={{ borderTop: `1px solid ${colors.border}`, padding: "24px 0" }}>
      <Heading as="h2" className="order-section-title" style={cartSectionTitle}>YOUR SELECTION</Heading>
      {items.map((item, index) => <Section key={item.id} style={{ padding: "16px 0", borderTop: index ? `1px solid ${colors.border}` : undefined }}>
        <Row>
          <Column style={{ width: "64px", verticalAlign: "middle" }}>
            {item.thumbnail ? <Img src={item.thumbnail} alt={item.title} width="56" style={{ maxWidth: "100%", height: "auto" }} /> : null}
          </Column>
          <Column style={{ paddingLeft: "8px", verticalAlign: "middle" }}>
            <Text style={{ fontFamily: FONT_STACK, color: colors.text, fontSize: "18px", lineHeight: "24px", fontWeight: 600, margin: 0 }}>{item.title}</Text>
            <Text style={{ ...cartText, color: colors.muted, fontSize: "14px", lineHeight: "21px", margin: "4px 0 0" }}>{item.variantTitle ? `${item.variantTitle} · ` : ""}Qty {item.quantity}</Text>
          </Column>
          <Column style={{ width: "84px", textAlign: "right", verticalAlign: "middle" }}><Text style={{ ...cartText, fontSize: "20px", fontWeight: 700, margin: 0 }}>{formatMoney(item.unitPrice * item.quantity, currencyCode)}</Text></Column>
        </Row>
      </Section>)}
      <Row style={{ borderTop: `2px solid ${colors.black}`, marginTop: "16px" }}>
        <Column><Text style={{ ...cartText, fontWeight: 700, margin: "16px 0 0" }}>Cart subtotal</Text></Column>
        <Column style={{ textAlign: "right" }}><Text style={{ ...cartText, fontSize: "20px", fontWeight: 700, margin: "16px 0 0" }}>{formatMoney(subtotal, currencyCode)}</Text></Column>
      </Row>
    </Section>
    <CartRecoveryAction href={recoveryUrl} label="Return to your cart" />
    <Text style={{ ...cartText, color: colors.muted, fontSize: "14px", lineHeight: "21px", textAlign: "center", margin: "0 0 16px" }}>Need a hand? Reply to this email and the MUSE team will help.</Text>
  </CartRecoveryEmailLayout>
}
