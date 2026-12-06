import { OrderEmailHead, OrderEmailHeader, OrderEmailCell, OrderEmailLink, OrderEmailSpan, OrderEmailButton, OrderEmailStrong } from "./OrderEmailDesign"
import {
  Body,
  Column,
  Container,
  Heading,
  Html,
  Img,
  Preview,
  Row,
  Section,
  Text,
} from "./OrderEmailDesign"
import { bgcolor, colors, DISPLAY_FONT_STACK, FONT_STACK, formatMoney, icons, logoUrl } from "./order-email-theme"
import type { EmailItem } from "./OrderConfirmationTemplate"

export type OrderArrivedNzProps = {
  customerName: string
  customerEmail: string
  displayId: string
  currencyCode: string
  shippingMethodLabel: string
  trackingNumber: string
  trackingUrl: string
  addressLines: string[]
  phone?: string | null
  items: EmailItem[]
  subtotal: number
  shippingTotal: number
  shippingProtectionAmount?: number
  discountTotal?: number
  taxTotal: number
  total: number
}

const nzPostLogoUrl =
  process.env.MUSE_NZ_POST_LOGO_URL || "https://musenz.com/email-icons/nz-post-logo-vertical-red.png"

const textStyle = {
  fontFamily: FONT_STACK,
  color: colors.text,
}

const cardStyle = {
  backgroundColor: colors.white,
  borderRadius: 0,
  padding: "24px 0",
  borderTop: `1px solid ${colors.border}`,
  marginBottom: "8px",
}

const softCardStyle = {
  backgroundColor: colors.creamDeep,
  borderRadius: 0,
  padding: "16px 12px",
}

const cardTitleStyle = {
  ...textStyle,
  fontFamily: DISPLAY_FONT_STACK,
  lineHeight: "34px",
  fontSize: "30px",
  fontWeight: "bold" as const,
  letterSpacing: "0.04em",
  color: colors.black,
  margin: "0 0 16px",
}

const ARRIVED_TIMELINE: { key: string; title: string; desc: string }[] = [
  { key: "confirmed", title: "Order confirmed", desc: "Your payment went through and your order is locked in." },
  { key: "packed", title: "Being prepped", desc: "Quality-checked and packed by our team." },
  { key: "international_transit", title: "International transit", desc: "On its way from our overseas warehouse." },
  { key: "arrived_nz", title: "Arrived in New Zealand", desc: "With NZ Post for the final delivery step." },
  { key: "delivered", title: "Delivered", desc: "Delivered to your address." },
]

function AddressLines({ lines, phone }: { lines: string[]; phone?: string | null }) {
  return (
    <>
      {lines.map((line, index) => (
        <Text
          key={index}
          style={{
            ...textStyle,
            color: index === 0 ? colors.black : colors.muted,
            fontWeight: index === 0 ? "bold" : "normal",
            fontSize: "14px",
            lineHeight: "1.5",
            margin: index === 0 ? "0 0 4px" : "2px 0",
          }}
        >
          {line}
        </Text>
      ))}
      {phone ? (
        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "10px 0 0" }}>
          Phone: {phone}
        </Text>
      ) : null}
    </>
  )
}

function IconSquare({ src, alt }: { src: string; alt: string }) {
  return (
    <table cellPadding="0" cellSpacing="0" role="presentation" bgcolor={colors.black}>
      <tr>
        <OrderEmailCell
          {...bgcolor(colors.black)}
          style={{
            width: "40px",
            height: "40px",
            borderRadius: 0,
            backgroundColor: colors.black,
            textAlign: "center",
            verticalAlign: "middle",
          }}
        >
          <Img src={src} alt={alt} width="18" height="18" style={{ margin: "0 auto" }} />
        </OrderEmailCell>
      </tr>
    </table>
  )
}

function SocialIcon({ href, src, alt }: { href: string; src: string; alt: string }) {
  return (
    <table cellPadding="0" cellSpacing="0" role="presentation" style={{ display: "inline-table", margin: "0 6px" }}>
      <tr>
        <OrderEmailCell {...bgcolor(colors.black)} style={{ width: "44px", height: "44px", backgroundColor: colors.black, textAlign: "center", verticalAlign: "middle" }}>
          <OrderEmailLink href={href} style={{ display: "block", padding: "13px", textDecoration: "none" }}>
            <Img src={src} alt={alt} width="18" height="18" style={{ margin: "0 auto" }} />
          </OrderEmailLink>
        </OrderEmailCell>
      </tr>
    </table>
  )
}

function Timeline() {
  const currentIndex = ARRIVED_TIMELINE.findIndex((step) => step.key === "arrived_nz")

  return (
    <>
      {ARRIVED_TIMELINE.map((step, index) => {
        const done = index <= currentIndex
        const isCurrent = index === currentIndex
        const isLast = index === ARRIVED_TIMELINE.length - 1

        return (
          <Row key={step.key}>
            <Column style={{ width: "32px", verticalAlign: "top" }}>
              <table cellPadding="0" cellSpacing="0" role="presentation" style={{ margin: "0 auto" }}>
                <tr>
                  <OrderEmailCell
                    style={{
                      width: "26px",
                      height: "26px",
                      borderRadius: 0,
                      backgroundColor: done ? colors.green : colors.creamDeep,
                      textAlign: "center",
                      verticalAlign: "middle",
                      fontFamily: FONT_STACK,
                      fontSize: "13px",
                      fontWeight: "bold",
                      color: done ? colors.white : colors.muted,
                      lineHeight: 1,
                    }}
                  >
                    {done ? "✓" : "•"}
                  </OrderEmailCell>
                </tr>
                {!isLast && (
                  <tr>
                    <OrderEmailCell style={{ textAlign: "center" }}>
                      <div style={{ width: "2px", height: "26px", backgroundColor: done ? colors.green : colors.border, margin: "3px auto" }} />
                    </OrderEmailCell>
                  </tr>
                )}
              </table>
            </Column>
            <Column style={{ verticalAlign: "top", paddingLeft: "14px", paddingBottom: isLast ? 0 : "18px" }}>
              <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", color: done ? colors.black : colors.muted, margin: 0 }}>
                {step.title}
                {isCurrent ? <OrderEmailSpan style={{ color: colors.green }}> — now</OrderEmailSpan> : null}
              </Text>
              <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "3px 0 0", lineHeight: "1.55" }}>
                {step.desc}
              </Text>
            </Column>
          </Row>
        )
      })}
    </>
  )
}

export function OrderArrivedNzTemplate({
  customerName,
  customerEmail,
  displayId,
  currencyCode,
  shippingMethodLabel,
  trackingNumber,
  trackingUrl,
  addressLines,
  phone,
  items,
  subtotal,
  shippingTotal,
  shippingProtectionAmount = 0,
  discountTotal = 0,
  taxTotal,
  total,
}: OrderArrivedNzProps) {
  return (
    <Html lang="en-NZ">
      <OrderEmailHead />
      <Preview>Your MUSE NZ order #{displayId} has arrived in New Zealand.</Preview>
      <Body className="em-bg-page" style={{ backgroundColor: colors.creamDeep, margin: 0, padding: 0, colorScheme: "light dark" }}>
        <table width="100%" cellPadding="0" cellSpacing="0" role="presentation" bgcolor={colors.creamDeep} className="em-bg-page" style={{ backgroundColor: colors.creamDeep }}>
          <tr>
            <OrderEmailCell>
              <OrderEmailHeader />

              <Container className="order-content" style={{ maxWidth: "600px", width: "100%", margin: "0 auto", padding: "32px 40px", boxSizing: "border-box" }}>
                <Section style={{ textAlign: "center", padding: "0 0 34px" }}>
                  <Text style={{ ...textStyle, color: colors.green, fontSize: "11.5px", fontWeight: "bold", letterSpacing: "0.06em", margin: "0 0 18px" }}>
                    ARRIVED IN NEW ZEALAND
                  </Text>
                  <Heading as="h1" className="order-hero" style={{ ...textStyle, fontFamily: DISPLAY_FONT_STACK, fontWeight: 700, fontSize: "40px", lineHeight: "44px", letterSpacing: 0, margin: "0 0 18px" }}>
                    Your order is nearly here.
                  </Heading>
                  <Text style={{ ...textStyle, color: colors.muted, fontSize: "17px", lineHeight: "26px", margin: "0 auto 22px", maxWidth: "420px" }}>
                    Thanks {customerName}, your parcel has landed in New Zealand and is now with NZ Post for final delivery.
                  </Text>
                  <OrderEmailButton href={trackingUrl}>Track order</OrderEmailButton>
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>TRACKING DETAILS</Heading>
                  <Row style={{ ...softCardStyle }} bgcolor={colors.creamDeep} className="em-bg-soft">
                    <Column style={{ width: "72px", verticalAlign: "middle" }}>
                      <table cellPadding="0" cellSpacing="0" role="presentation">
                        <tr>
                          <OrderEmailCell style={{ width: "62px", height: "62px", borderRadius: 0, backgroundColor: colors.white, textAlign: "center", verticalAlign: "middle" }}>
                            <Img src={nzPostLogoUrl} alt="NZ Post" width="46" style={{ margin: "0 auto", display: "block" }} />
                          </OrderEmailCell>
                        </tr>
                      </table>
                    </Column>
                    <Column style={{ paddingLeft: "8px", verticalAlign: "middle" }}>
                      <Text style={{ ...textStyle, fontSize: "13px", fontWeight: "bold", margin: 0 }}>NZ Post final delivery</Text>
                      <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", margin: "2px 0 0" }}>
                        Tracking #{trackingNumber}
                      </Text>
                    </Column>
                  </Row>

                  <Section style={{ marginTop: "20px" }}>
                    <Row>
                      <Column>
                        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Status</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, color: colors.green, fontSize: "14px", fontWeight: "bold", margin: "7px 0" }}>Arrived in NZ</Text>
                      </Column>
                    </Row>
                    <Row>
                      <Column>
                        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Tracking number</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", margin: "7px 0" }}>{trackingNumber} ⧉</Text>
                      </Column>
                    </Row>
                    <Row>
                      <Column>
                        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Delivery window</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>Usually 2–3 days</Text>
                      </Column>
                    </Row>
                  </Section>
                </Section>

                <Section style={{ backgroundColor: "#FFF5F3", borderLeft: "3px solid #E1251B", borderRadius: 0, padding: "20px 22px", marginBottom: "16px" }} bgcolor="#FFF5F3">
                  <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", color: colors.black, margin: "0 0 8px" }}>
                    Heads up for delivery
                  </Text>
                  <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.65", margin: 0 }}>
                    NZ Post parcels can require a signature. If no one is home, you may receive a card to collect it from your local NZ Post depot or office.
                  </Text>
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>ORDER SUMMARY</Heading>
                  {items.map((item, index) => (
                    <Section key={item.id} style={{ ...softCardStyle, marginTop: index ? "10px" : 0 }} bgcolor={colors.creamDeep} className="em-bg-soft">
                      <Row>
                        <Column style={{ width: "64px", verticalAlign: "middle" }}>
                          {item.thumbnail ? (
                            <Img src={item.thumbnail} alt={item.title} width="56" style={{ borderRadius: 0, maxWidth: "100%", height: "auto" }} />
                          ) : (
                            <table cellPadding="0" cellSpacing="0" role="presentation">
                              <tr>
                                <OrderEmailCell {...bgcolor(colors.white)} style={{ width: "72px", height: "72px", borderRadius: 0, backgroundColor: colors.white }} />
                              </tr>
                            </table>
                          )}
                        </Column>
                        <Column style={{ paddingLeft: "8px", verticalAlign: "middle" }}>
                          <Text style={{ ...textStyle, fontSize: "15px", fontWeight: "bold", margin: 0 }}>{item.title}</Text>
                          <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "4px 0 8px" }}>
                            {item.variantTitle ? `${item.variantTitle} · ` : ""}Qty {item.quantity}
                          </Text>
                          <table cellPadding="0" cellSpacing="0" role="presentation">
                            <tr>
                              <OrderEmailCell
                                {...bgcolor(colors.blueSoft)}
                                style={{
                                  fontFamily: FONT_STACK,
                                  fontSize: "12px",
                                  fontWeight: "bold",
                                  letterSpacing: "0.04em",
                                  color: colors.blue,
                                  backgroundColor: colors.blueSoft,
                                  borderRadius: 0,
                                  padding: "4px 11px",
                                  overflowWrap: "anywhere",
                                }}
                              >
                                {shippingMethodLabel.toUpperCase()}
                              </OrderEmailCell>
                            </tr>
                          </table>
                        </Column>
                        <Column style={{ width: "72px", textAlign: "right", verticalAlign: "middle" }}>
                          <Text style={{ ...textStyle, fontSize: "15px", fontWeight: "bold", margin: 0 }}>{formatMoney(item.unitPrice * item.quantity, currencyCode)}</Text>
                        </Column>
                      </Row>
                    </Section>
                  ))}

                  <Section style={{ marginTop: "22px" }}>
                    <Row>
                      <Column>
                        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Subtotal</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(subtotal, currencyCode)}</Text>
                      </Column>
                    </Row>
                    <Row>
                      <Column>
                        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Shipping — {shippingMethodLabel}</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0", color: shippingTotal ? colors.text : colors.green, fontWeight: shippingTotal ? "normal" : "bold" }}>
                          {shippingTotal ? formatMoney(shippingTotal, currencyCode) : "Free"}
                        </Text>
                      </Column>
                    </Row>
                    {shippingProtectionAmount > 0 ? (
                      <Row>
                        <Column>
                          <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Shipping protection</Text>
                        </Column>
                        <Column style={{ textAlign: "right" }}>
                          <Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(shippingProtectionAmount, currencyCode)}</Text>
                        </Column>
                      </Row>
                    ) : null}
                    {discountTotal > 0 ? (
                      <Row>
                        <Column>
                          <Text style={{ ...textStyle, color: colors.green, fontSize: "14px", margin: "7px 0" }}>Discount</Text>
                        </Column>
                        <Column style={{ textAlign: "right" }}>
                          <Text style={{ ...textStyle, color: colors.green, fontSize: "14px", margin: "7px 0" }}>-{formatMoney(discountTotal, currencyCode)}</Text>
                        </Column>
                      </Row>
                    ) : null}
                    <Row>
                      <Column>
                        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>GST included</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(taxTotal, currencyCode)}</Text>
                      </Column>
                    </Row>
                    <Row style={{ borderTop: `2px solid ${colors.black}` }}>
                      <Column>
                        <Text style={{ ...textStyle, fontSize: "17px", fontWeight: "bold", margin: "16px 0 0" }}>Total paid</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, fontSize: "17px", fontWeight: "bold", margin: "16px 0 0" }}>{formatMoney(total, currencyCode)}</Text>
                      </Column>
                    </Row>
                  </Section>
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>DELIVERING TO</Heading>
                  <AddressLines lines={addressLines} phone={phone} />
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>WHAT HAPPENS NEXT</Heading>
                  <Timeline />
                </Section>

                <Section style={{ ...cardStyle, padding: "30px 24px", textAlign: "center" }}>
                  <Text style={{ ...textStyle, fontSize: "15px", fontWeight: "bold", color: colors.black, margin: "0 0 7px" }}>Thanks for backing MUSE.</Text>
                  <Text style={{ ...textStyle, color: colors.muted, fontSize: "13px", lineHeight: "1.65", margin: 0 }}>
                    Sourced, inspected, and shipped to NZ — backed by our 30-day money-back guarantee.
                  </Text>
                </Section>

                <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", textAlign: "center", margin: "6px 0 0" }}>
                  Delivery update sent to {customerEmail}
                </Text>
              </Container>

              <Section style={{ backgroundColor: colors.black, padding: "40px 18px 30px", marginTop: "22px" }} bgcolor={colors.black} className="em-bg-dark">
                <Container style={{ maxWidth: "480px", margin: "0 auto" }}>
                  <Section style={{ textAlign: "center", marginBottom: "20px" }}>
                    <Img src={logoUrl} width="120" alt="MUSE NZ" style={{ margin: "0 auto" }} />
                  </Section>
                  <Text style={{ ...textStyle, fontSize: "14px", color: "#999999", lineHeight: "1.65", textAlign: "center", margin: "0 auto 24px", maxWidth: "320px" }}>
                    An online store for footwear, apparel, and everyday essentials. Shop current products with tracked delivery, and local support.
                  </Text>
                  <Section style={{ textAlign: "center", marginBottom: "24px" }}>
                    <SocialIcon href="https://instagram.com/muse.nz" src={icons.instagram} alt="Instagram" />
                    <SocialIcon href="https://facebook.com/muse.nz" src={icons.facebook} alt="Facebook" />
                  </Section>
                  <Text style={{ textAlign: "center", fontSize: "11.5px", color: "#999999", margin: "0 0 20px" }}>
                    <OrderEmailLink href="https://musenz.com/faq" style={{ color: "#999999", marginRight: "16px" }}>FAQ</OrderEmailLink>
                    <OrderEmailLink href={trackingUrl} style={{ color: "#999999", marginRight: "16px" }}>Track Order</OrderEmailLink>
                    <OrderEmailLink href="https://musenz.com/returns" style={{ color: "#999999", marginRight: "16px" }}>Returns</OrderEmailLink>
                    <OrderEmailLink href="mailto:support@musenz.com" style={{ color: "#999999" }}>Contact Us</OrderEmailLink>
                  </Text>
                  <Text style={{ textAlign: "center", fontSize: "11px", color: "#9C9892", margin: 0 }}>
                    © {new Date().getFullYear()} MUSE NZ. All rights reserved.
                  </Text>
                </Container>
              </Section>
            </OrderEmailCell>
          </tr>
        </table>
      </Body>
    </Html>
  )
}
