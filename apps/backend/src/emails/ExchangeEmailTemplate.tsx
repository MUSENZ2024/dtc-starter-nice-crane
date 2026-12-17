import type { EmailItem } from "./OrderConfirmationTemplate"
import { Body, Column, Container, Heading, Html, Img, Preview, Row, Section, Text,
  OrderEmailHead, OrderEmailHeader, OrderEmailButton, OrderEmailLink } from "./OrderEmailDesign"
import { colors, DISPLAY_FONT_STACK, FONT_STACK, logoUrl } from "./order-email-theme"

export type ExchangeEmailStage = "confirmed" | "preparing" | "shipped" | "arrived_nz"
export const EXCHANGE_EMAIL_COPY: Record<ExchangeEmailStage, { subject: string; title: string; intro: string }> = {
  confirmed: { subject: "MUSE NZ: Your exchange is confirmed", title: "EXCHANGE CONFIRMED.",
    intro: "We've confirmed your exchange and saved the replacement details below. We'll email you as your replacement moves through preparation and shipping." },
  preparing: { subject: "MUSE NZ: Your replacement is being prepared", title: "REPLACEMENT IN PREP.",
    intro: "We're preparing your replacement. You'll receive another email with its tracking details once it has shipped." },
  shipped: { subject: "MUSE NZ: Your replacement has shipped", title: "REPLACEMENT ON THE WAY.",
    intro: "Your replacement shipment is on its way. Use the tracking number below to follow its journey." },
  arrived_nz: { subject: "MUSE NZ: Your replacement has arrived in NZ", title: "YOUR REPLACEMENT IS IN NZ.",
    intro: "Your replacement shipment has arrived in New Zealand. Follow the tracking updates below for clearance and local delivery progress." },
}
export type ExchangeEmailProps = {
  stage: ExchangeEmailStage; customerName: string; customerEmail: string;
  orderNumber: string; exchangeNumber: string; items: EmailItem[]; addressLines: string[];
  phone?: string | null; trackingNumber?: string; trackingUrl?: string;
}
const text = { fontFamily: FONT_STACK, color: colors.text }
const steps: { key: ExchangeEmailStage; label: string }[] = [
  { key: "confirmed", label: "Exchange confirmed" }, { key: "preparing", label: "Replacement preparing" },
  { key: "shipped", label: "Replacement shipped" }, { key: "arrived_nz", label: "Arrived in NZ" },
]
export default function ExchangeEmailTemplate(props: ExchangeEmailProps) {
  const copy = EXCHANGE_EMAIL_COPY[props.stage]
  const active = steps.findIndex(step => step.key === props.stage)
  return <Html><OrderEmailHead /><Preview>{copy.subject} · Order #{props.orderNumber}</Preview>
    <Body className="em-bg-page" style={{ margin: 0, backgroundColor: colors.cream }}>
      <OrderEmailHeader />
      <Container className="order-content" style={{ padding: "36px 32px", backgroundColor: colors.cream }}>
        <Text style={{ ...text, fontSize: "12px", letterSpacing: "0.08em", fontWeight: 700 }}>EXCHANGE #{props.exchangeNumber} · ORDER #{props.orderNumber}</Text>
        <Heading className="order-hero" style={{ ...text, fontFamily: DISPLAY_FONT_STACK, fontSize: "42px", lineHeight: "44px", fontWeight: 700, margin: "18px 0 24px" }}>{copy.title}</Heading>
        <Text style={{ ...text, fontSize: "16px", lineHeight: "26px" }}>Hi {props.customerName},</Text>
        <Text style={{ ...text, fontSize: "16px", lineHeight: "26px" }}>{copy.intro}</Text>
        <Section style={{ borderTop: `1px solid ${colors.border}`, padding: "24px 0" }}>
          {steps.map((step, index) => <Text key={step.key} style={{ ...text, color: index <= active ? colors.text : colors.muted, fontSize: "14px", fontWeight: index === active ? 700 : 400, margin: "8px 0" }}>{index <= active ? "●" : "○"} {step.label}</Text>)}
        </Section>
        <Section style={{ borderTop: `1px solid ${colors.border}`, padding: "24px 0" }}>
          <Heading className="order-section-title" as="h2" style={{ ...text, fontFamily: DISPLAY_FONT_STACK, fontSize: "30px", lineHeight: "34px", margin: "0 0 20px" }}>{props.trackingNumber ? "IN THIS REPLACEMENT SHIPMENT" : "YOUR REPLACEMENT"}</Heading>
          {props.items.map(item => <Row key={item.id} style={{ marginBottom: "20px" }}>
            <Column style={{ width: "64px", verticalAlign: "top" }}>{item.thumbnail ? <Img src={item.thumbnail} alt={item.title} width="64" height="64" style={{ objectFit: "cover" }} /> : null}</Column>
            <Column style={{ paddingLeft: "16px", verticalAlign: "top" }}>
              <Text style={{ ...text, fontSize: "15px", fontWeight: 700, margin: "0 0 5px" }}>{item.title}</Text>
              <Text style={{ ...text, color: colors.muted, fontSize: "14px", margin: "0 0 5px" }}>{item.variantTitle}</Text>
              <Text style={{ ...text, fontSize: "14px", margin: 0 }}>Quantity: {item.quantity}</Text>
            </Column>
          </Row>)}
        </Section>
        {props.trackingNumber && <Section style={{ backgroundColor: colors.greenSoft, padding: "20px 16px", marginBottom: "24px", textAlign: "center" }}>
          <Text style={{ ...text, fontSize: "13px", margin: "0 0 8px" }}>REPLACEMENT TRACKING</Text>
          <Text style={{ ...text, fontWeight: 700, fontSize: "18px", margin: "0 0 16px" }}>{props.trackingNumber}</Text>
          <OrderEmailButton href={props.trackingUrl || "https://musenz.com/track"}>Track replacement</OrderEmailButton>
        </Section>}
        <Section style={{ borderTop: `1px solid ${colors.border}`, padding: "24px 0" }}>
          <Heading as="h2" style={{ ...text, fontFamily: DISPLAY_FONT_STACK, fontSize: "30px", lineHeight: "34px", margin: "0 0 16px" }}>DELIVERY DETAILS</Heading>
          {props.addressLines.map((line, index) => <Text key={index} style={{ ...text, fontSize: "14px", margin: "4px 0" }}>{line}</Text>)}
          {props.phone && <Text style={{ ...text, fontSize: "14px" }}>Phone: {props.phone}</Text>}
        </Section>
        <Text style={{ ...text, fontSize: "14px", lineHeight: "24px" }}>Need help with your exchange? Reply to this email or contact <OrderEmailLink href="mailto:support@musenz.com" style={{ color: colors.text, fontWeight: 700 }}>support@musenz.com</OrderEmailLink>.</Text>
        <Text style={{ ...text, fontSize: "15px", fontWeight: 700 }}>Thanks for backing MUSE.</Text>
        <Text style={{ ...text, color: colors.muted, fontSize: "11px", textAlign: "center", marginTop: "24px" }}>Exchange update sent to {props.customerEmail}</Text>
      </Container>
      <Section className="em-bg-dark" bgcolor={colors.black} style={{ backgroundColor: colors.black, padding: "36px 20px", textAlign: "center" }}>
        <Container><Img src={logoUrl} alt="MUSE NZ" width="120" style={{ margin: "0 auto 20px" }} />
          <Text style={{ ...text, color: "#999999", fontSize: "13px", lineHeight: "22px" }}>An online store for footwear, apparel, and everyday essentials. Tracked delivery and local support.</Text>
          <Text style={{ ...text, fontSize: "12px" }}><OrderEmailLink href="https://musenz.com/faq" style={{ color: "#999999" }}>FAQ</OrderEmailLink>{" · "}<OrderEmailLink href="https://musenz.com/track" style={{ color: "#999999" }}>Track Order</OrderEmailLink>{" · "}<OrderEmailLink href="https://instagram.com/muse.nz" style={{ color: "#999999" }}>@muse.nz</OrderEmailLink></Text>
          <Text style={{ ...text, color: "#999999", fontSize: "11px" }}>© {new Date().getFullYear()} MUSE NZ. All rights reserved.</Text>
        </Container>
      </Section>
    </Body>
  </Html>
}
