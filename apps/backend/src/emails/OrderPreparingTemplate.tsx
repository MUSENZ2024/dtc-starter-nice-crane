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
import { bgcolor, colors, DISPLAY_FONT_STACK, FONT_STACK, formatMoney, FulfillmentType, icons, logoUrl } from "./order-email-theme"
import type { EmailItem } from "./OrderConfirmationTemplate"

export type OrderPreparingProps = {
  customerName: string
  customerEmail: string
  displayId: string
  createdAt: string
  currencyCode: string
  subtotal?: number
  shippingTotal?: number
  shippingProtectionAmount?: number
  discountTotal?: number
  taxTotal?: number
  total: number
  shippingMethodLabel: string
  addressLines: string[]
  phone?: string | null
  items: EmailItem[]
  fulfillmentType: FulfillmentType
}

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

const PREP_TIMELINE: Record<FulfillmentType, { title: string; desc: string }[]> = {
  nzstock: [
    { title: "Order confirmed", desc: "Confirmation sent to your inbox." },
    { title: "Being prepped", desc: "Quality-checked and packed by our team." },
    { title: "Shipped", desc: "Tracking number sent by email once it leaves our workspace." },
    { title: "Delivered", desc: "Delivered to your address." },
  ],
  standard: [
    { title: "Order confirmed", desc: "Confirmation sent to your inbox." },
    { title: "Being prepped", desc: "Quality-checked and packed by our overseas partner." },
    { title: "International transit", desc: "On its way from our overseas warehouse." },
    { title: "Arrived in New Zealand", desc: "Handed to the courier for final delivery." },
    { title: "Delivered", desc: "Delivered to your address." },
  ],
}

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
        <OrderEmailCell {...bgcolor(colors.black)} style={{ width: "40px", height: "40px", borderRadius: 0, backgroundColor: colors.black, textAlign: "center", verticalAlign: "middle" }}>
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

function Timeline({ type }: { type: FulfillmentType }) {
  const steps = PREP_TIMELINE[type]
  const currentIndex = 1

  return (
    <>
      {steps.map((step, index) => {
        const done = index <= currentIndex
        const isCurrent = index === currentIndex
        const isLast = index === steps.length - 1

        return (
          <Row key={step.title}>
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

export function OrderPreparingTemplate({
  customerName,
  customerEmail,
  displayId,
  createdAt,
  currencyCode,
  subtotal,
  shippingTotal,
  shippingProtectionAmount = 0,
  discountTotal = 0,
  taxTotal = 0,
  total,
  shippingMethodLabel,
  addressLines,
  phone,
  items,
  fulfillmentType,
}: OrderPreparingProps) {
  const itemSubtotal = subtotal ?? items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0)
  const shippingAmount = shippingTotal ?? Math.max(0, total - itemSubtotal - taxTotal + discountTotal - shippingProtectionAmount)

  return (
    <Html lang="en-NZ">
      <OrderEmailHead />
      <Preview>Your MUSE NZ order #{displayId} is being prepped.</Preview>
      <Body className="em-bg-page" style={{ backgroundColor: colors.creamDeep, margin: 0, padding: 0, colorScheme: "light dark" }}>
        <table width="100%" cellPadding="0" cellSpacing="0" role="presentation" bgcolor={colors.creamDeep} className="em-bg-page" style={{ backgroundColor: colors.creamDeep }}>
          <tr>
            <OrderEmailCell>
              <OrderEmailHeader />

              <Container className="order-content" style={{ maxWidth: "600px", width: "100%", margin: "0 auto", padding: "32px 40px", boxSizing: "border-box" }}>
                <Section style={{ textAlign: "center", padding: "0 0 34px" }}>
                  <Text style={{ ...textStyle, color: colors.green, fontSize: "11.5px", fontWeight: "bold", letterSpacing: "0.06em", margin: "0 0 18px" }}>
                    BEING PREPPED
                  </Text>
                  <Heading as="h1" className="order-hero" style={{ ...textStyle, fontFamily: DISPLAY_FONT_STACK, fontWeight: 700, fontSize: "40px", lineHeight: "44px", letterSpacing: 0, margin: "0 0 18px" }}>
                    Your order is in the works.
                  </Heading>
                  <table cellPadding="0" cellSpacing="0" role="presentation" style={{ margin: "0 auto 18px" }}>
                    <tr>
                      <OrderEmailCell
                        {...bgcolor(colors.black)}
                        style={{
                          backgroundColor: colors.black,
                          borderRadius: 0,
                          padding: "10px 22px",
                          fontFamily: FONT_STACK,
                          fontSize: "16px",
                          fontWeight: "bold",
                          color: colors.white,
                          overflowWrap: "anywhere",
                        }}
                      >
                        Order <OrderEmailSpan style={{ color: colors.yellow }}>#{displayId}</OrderEmailSpan>
                      </OrderEmailCell>
                    </tr>
                  </table>
                  <Text style={{ ...textStyle, color: colors.muted, fontSize: "17px", lineHeight: "26px", margin: "0 auto", maxWidth: "420px" }}>
                    Thanks {customerName}, your order is locked in and being prepped for shipment.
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
                        <Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(itemSubtotal, currencyCode)}</Text>
                      </Column>
                    </Row>
                    <Row>
                      <Column>
                        <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Shipping — {shippingMethodLabel}</Text>
                      </Column>
                      <Column style={{ textAlign: "right" }}>
                        <Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0", color: shippingAmount ? colors.text : colors.green, fontWeight: shippingAmount ? "normal" : "bold" }}>
                          {shippingAmount ? formatMoney(shippingAmount, currencyCode) : "Free"}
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
                  <Section style={{ marginBottom: "20px" }}>
                    <AddressLines lines={addressLines} phone={phone} />
                  </Section>
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>WHAT HAPPENS NEXT</Heading>
                  <Timeline type={fulfillmentType} />
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>WHAT'S NEXT</Heading>
                  <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.7", margin: "0 0 9px" }}>
                    → We'll email you when it ships with your tracking number.
                  </Text>
                  <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.7", margin: "0 0 9px" }}>
                    → You can use the tracking page once that number is live.
                  </Text>
                  <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.7", margin: 0 }}>
                    → Questions? Reply to this email or DM <OrderEmailLink href="https://instagram.com/muse.nz" style={{ color: colors.text, fontWeight: "bold" }}>@muse.nz</OrderEmailLink>.
                  </Text>
                </Section>

                <Section style={{ ...cardStyle, padding: "20px 0", textAlign: "center" }}>
                  {["INSPECTED DISPATCH", "30-DAY MONEY BACK", "AUCKLAND PICKUP"].map((label) => (
                    <Text key={label} style={{ ...textStyle, display: "inline-block", fontSize: "12px", lineHeight: "18px", fontWeight: "bold", margin: "4px", padding: "8px" }}>
                      {label}
                    </Text>
                  ))}
                </Section>

                <Section style={{ ...cardStyle, padding: "30px 24px", textAlign: "center" }}>
                  <Text style={{ ...textStyle, fontSize: "15px", fontWeight: "bold", color: colors.black, margin: "0 0 7px" }}>Thanks for backing MUSE.</Text>
                  <Text style={{ ...textStyle, color: colors.muted, fontSize: "13px", lineHeight: "1.65", margin: 0 }}>
                    Sourced, inspected, and shipped to NZ — backed by our 30-day money-back guarantee.
                  </Text>
                </Section>

                <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", textAlign: "center", margin: "6px 0 0" }}>
                  Prep update sent to {customerEmail}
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
                    <OrderEmailLink href="https://musenz.com/track" style={{ color: "#999999", marginRight: "16px" }}>Track Order</OrderEmailLink>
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
