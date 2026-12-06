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
import { bgcolor, colors, DISPLAY_FONT_STACK, FONT_STACK, formatEta, formatMoney, formatPaymentDate, FulfillmentType, icons, logoUrl } from "./order-email-theme"

export type EmailItem = {
  id: string
  title: string
  variantTitle?: string | null
  quantity: number
  unitPrice: number
  thumbnail?: string | null
  fulfillmentType: FulfillmentType
}

export type Shipment = {
  type: FulfillmentType
  label?: string
  items: EmailItem[]
}

export type OrderConfirmationProps = {
  customerName: string
  customerEmail: string
  displayId: string
  createdAt: string
  currencyCode: string
  subtotal: number
  shippingTotal: number
  shippingProtectionAmount: number
  discountTotal: number
  taxTotal: number
  total: number
  addressLines: string[]
  phone?: string | null
  billingAddressLines?: string[] | null
  billingPhone?: string | null
  shipments: Shipment[]
  trackingUrl: string
  shippingMethodLabel: string
  paymentMethodLabel: string
  // Present only for MUSE Pay (split-payment) orders — see order-placed.ts.
  // Orders paid this way don't ship until the final instalment clears, so
  // their presence here swaps out the shipping timeline for a payment
  // schedule and adjusts copy that otherwise assumes the order is shipping.
  musePay?: {
    baseCents: number
    finalCents: number
  }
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

/** Each step: a 4-stage timeline for NZ Stock, 6-stage for Standard Delivery. */
const TIMELINE_STEPS: Record<FulfillmentType, { title: string; desc: string }[]> = {
  nzstock: [
    { title: "Order confirmed", desc: "Your payment went through and your order is locked in." },
    { title: "Packed in Auckland", desc: "Quality-checked and packed by our team." },
    { title: "Shipped", desc: "Tracking number sent by email once it leaves our workspace." },
    { title: "Delivered", desc: "Tag @muse.nz when you wear it — 10% off your next order." },
  ],
  standard: [
    { title: "Order confirmed", desc: "Your payment went through and your order is locked in." },
    { title: "Being prepped", desc: "Quality-checked and packed by our team." },
    { title: "International transit", desc: "On its way from our overseas warehouse." },
    { title: "Arrived in New Zealand", desc: "Handed to NZ Post for final delivery." },
    { title: "Delivered", desc: "Tag @muse.nz when you wear it — 10% off your next order." },
  ],
}

/** Timeline: a vertical stack of circular step-dots connected by a thin rail, label + description beside each. */
function Timeline({ type }: { type: FulfillmentType }) {
  const steps = TIMELINE_STEPS[type]
  return (
    <>
      {steps.map((step, index) => {
        const done = index === 0
        const isLast = index === steps.length - 1
        const dotColor = done ? colors.green : colors.creamDeep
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
                      backgroundColor: dotColor,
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

/**
 * Each address component gets its own Text element instead of one block
 * joined with "\n" + white-space:pre-line — that single-blob approach
 * rendered as one continuous run with no line breaks at all in Gmail's
 * mobile app (its dark-mode sanitizer drops white-space:pre-line), so this
 * is the more robust, client-proof way to get reliable line breaks. Phone
 * gets its own visually separated line so it doesn't read as part of the
 * postal address.
 */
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

export function OrderConfirmationTemplate({
  customerName,
  customerEmail,
  displayId,
  createdAt,
  currencyCode,
  subtotal,
  shippingTotal,
  shippingProtectionAmount,
  discountTotal,
  taxTotal,
  total,
  addressLines,
  phone,
  billingAddressLines,
  billingPhone,
  shipments,
  trackingUrl,
  shippingMethodLabel,
  paymentMethodLabel,
  musePay,
}: OrderConfirmationProps) {
  const mixed = shipments.length > 1
  const items = shipments.flatMap((shipment) => shipment.items)

  // Stripe schedule: 3 weekly base-price phases starting today, then 1 final
  // phase a week after the third — matches getSplitPayInstallments() in
  // apps/storefront/src/lib/split-pay.ts.
  const installments = musePay
    ? [
        { label: "Payment 1 of 4", sub: "today", days: 0, cents: musePay.baseCents },
        { label: "Payment 2 of 4", sub: "", days: 7, cents: musePay.baseCents },
        { label: "Payment 3 of 4", sub: "", days: 14, cents: musePay.baseCents },
        { label: "Payment 4 of 4 — final", sub: "", days: 21, cents: musePay.finalCents },
      ]
    : []

  return (
    <Html lang="en-NZ">
      <OrderEmailHead />
      <Preview>{musePay ? `Your MUSE Pay order #${displayId} is confirmed — 4 weekly payments, ships after the final one.` : `Your MUSE NZ order #${displayId} is locked in.`}</Preview>
      <Body className="em-bg-page" style={{ backgroundColor: colors.creamDeep, margin: 0, padding: 0, colorScheme: "light dark" }}>
        <table width="100%" cellPadding="0" cellSpacing="0" role="presentation" bgcolor={colors.creamDeep} className="em-bg-page" style={{ backgroundColor: colors.creamDeep }}>
          <tr>
            <OrderEmailCell>
        <OrderEmailHeader />
        <Container className="order-content" style={{ maxWidth: "600px", width: "100%", margin: "0 auto", padding: "32px 40px", boxSizing: "border-box" }}>
          <Section style={{ textAlign: "center", padding: "0 0 36px" }}>
            <Text style={{ ...textStyle, color: colors.green, fontSize: "11.5px", fontWeight: "bold", letterSpacing: "0.06em", margin: "0 0 18px" }}>
              ORDER CONFIRMED
            </Text>
            <Heading as="h1" className="order-hero" style={{ ...textStyle, fontFamily: DISPLAY_FONT_STACK, fontWeight: 700, fontSize: "40px", lineHeight: "44px", letterSpacing: 0, margin: "0 0 18px" }}>
              {musePay ? "Your MUSE Pay order is confirmed." : "Your order is locked in."}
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
            <Text style={{ ...textStyle, color: colors.muted, fontSize: "17px", lineHeight: "26px", margin: "0 auto", maxWidth: "400px" }}>
              {musePay
                ? `Thanks ${customerName} — paid via MUSE Pay across 4 weekly payments. Your order ships once the final payment clears.`
                : `Thanks ${customerName} — we're prepping your order now and will email the moment it ships.`}
            </Text>
          </Section>

          {/* ============== ORDER SUMMARY ============== */}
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
                        <tr><OrderEmailCell {...bgcolor(colors.white)} style={{ width: "72px", height: "72px", borderRadius: 0, backgroundColor: colors.white }} /></tr>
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
              <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Subtotal</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(subtotal, currencyCode)}</Text></Column></Row>
              <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Shipping — {shippingMethodLabel}</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0", color: shippingTotal ? colors.text : colors.green, fontWeight: shippingTotal ? "normal" : "bold" }}>{shippingTotal ? formatMoney(shippingTotal, currencyCode) : "Free"}</Text></Column></Row>
              {shippingProtectionAmount > 0 ? <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Shipping protection</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(shippingProtectionAmount, currencyCode)}</Text></Column></Row> : null}
              {discountTotal > 0 ? <Row><Column><Text style={{ ...textStyle, color: colors.green, fontSize: "14px", margin: "7px 0" }}>Discount</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, color: colors.green, fontSize: "14px", margin: "7px 0" }}>−{formatMoney(discountTotal, currencyCode)}</Text></Column></Row> : null}
              <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>GST included</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(taxTotal, currencyCode)}</Text></Column></Row>
              <Row style={{ borderTop: `2px solid ${colors.black}` }}><Column><Text style={{ ...textStyle, fontSize: "17px", fontWeight: "bold", margin: "16px 0 0" }}>Total paid</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "17px", fontWeight: "bold", margin: "16px 0 0" }}>{formatMoney(total, currencyCode)}</Text></Column></Row>
            </Section>

            <Row style={{ ...softCardStyle, marginTop: "18px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
              <Column style={{ width: "58px", verticalAlign: "middle" }}>
                <IconSquare src={icons.card} alt="Payment method" />
              </Column>
              <Column style={{ paddingLeft: "8px", verticalAlign: "middle" }}>
                <Text style={{ ...textStyle, fontSize: "13px", fontWeight: "bold", margin: 0 }}>Paid with {paymentMethodLabel}</Text>
                <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", margin: "2px 0 0" }}>
                  {musePay ? "4 weekly payments — not charged in full today" : `Order #${displayId}`}
                </Text>
              </Column>
            </Row>
          </Section>

          {/* ============== MUSE PAY: PAYMENT SCHEDULE ============== */}
          {musePay ? (
            <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
              <Heading as="h2" className="order-section-title" style={cardTitleStyle}>YOUR PAYMENT SCHEDULE</Heading>
              {installments.map((installment, index) => (
                <Row
                  key={installment.label}
                  style={{
                    borderTop: index ? `1px solid ${colors.border}` : "none",
                    padding: "14px 0",
                    backgroundColor: index === 3 ? colors.greenSoft : "transparent",
                    borderRadius: 0,
                    paddingLeft: index === 3 ? "12px" : 0,
                    paddingRight: index === 3 ? "12px" : 0,
                  }}
                  bgcolor={index === 3 ? colors.greenSoft : undefined}
                >
                  <Column>
                    <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", color: index === 3 ? colors.green : colors.black, margin: 0 }}>
                      {installment.label}
                    </Text>
                    <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "3px 0 0" }}>
                      {installment.sub || formatPaymentDate(createdAt, installment.days)}
                    </Text>
                  </Column>
                  <Column style={{ textAlign: "right" }}>
                    <Text style={{ ...textStyle, fontSize: "15px", fontWeight: "bold", color: colors.black, margin: 0 }}>{formatMoney(installment.cents / 100, currencyCode)}</Text>
                  </Column>
                </Row>
              ))}
              <Row style={{ backgroundColor: colors.creamDeep, borderRadius: 0, marginTop: "16px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
                <Column style={{ width: "58px", padding: "13px 0 13px 14px", verticalAlign: "middle" }}>
                  <IconSquare src={icons.card} alt="Card" />
                </Column>
                <Column style={{ padding: "13px 14px", verticalAlign: "middle" }}>
                  <Text style={{ ...textStyle, fontSize: "14px", lineHeight: "1.55", margin: 0 }}>
                    Charged automatically to the card you saved at checkout. No action needed unless your card details change.
                  </Text>
                </Column>
              </Row>
            </Section>
          ) : null}

          {/* ============== MUSE PAY: WHEN DOES THIS SHIP + HOW IT WORKS ============== */}
          {musePay ? (
            <Section style={{ backgroundColor: colors.blueSoft, borderRadius: 0, padding: "22px 24px", marginBottom: "16px" }} bgcolor={colors.blueSoft}>
              <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", color: colors.blue, margin: "0 0 7px" }}>When does this ship?</Text>
              <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.65", margin: 0 }}>
                Your order ships once your final payment (Payment 4 of 4) is received — we'll send a separate shipping confirmation at that point. Nothing ships before then.
              </Text>
            </Section>
          ) : null}

          {musePay ? (
            <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
              <Heading as="h2" className="order-section-title" style={cardTitleStyle}>HOW MUSE PAY WORKS</Heading>
              <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.7", margin: "0 0 14px" }}>
                MUSE Pay is our own instalment option — separate from Afterpay and Klarna. It splits your order into <OrderEmailStrong>4 weekly payments</OrderEmailStrong> charged automatically to the card you saved at checkout.
              </Text>
              <Section style={{ ...softCardStyle, marginBottom: "14px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
                {[
                  "Your first payment was taken today to confirm the order.",
                  "The remaining 3 payments are charged automatically, one per week.",
                  "Your order ships once the 4th and final payment clears.",
                  "No credit checks, no interest, no extra fees.",
                ].map((line, index) => (
                  <Text
                    key={line}
                    style={{ ...textStyle, color: colors.text, fontSize: "13px", lineHeight: "1.6", margin: index ? "8px 0 0" : 0 }}
                  >
                    {index + 1}. {line}
                  </Text>
                ))}
              </Section>
              <Text style={{ ...textStyle, fontSize: "14px", margin: 0 }}>
                <OrderEmailLink href="https://musenz.com/faq#split-pay" style={{ color: colors.text, fontWeight: "bold" }}>Read more about MUSE Pay in our FAQ →</OrderEmailLink>
              </Text>
            </Section>
          ) : null}

          {/* ============== DELIVERY DETAILS ============== */}
          <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
            <Heading as="h2" className="order-section-title" style={cardTitleStyle}>{musePay ? "DELIVERING TO (ONCE PAID OFF)" : "DELIVERING TO"}</Heading>
            <Section style={{ marginBottom: "20px" }}>
              <AddressLines lines={addressLines} phone={phone} />
            </Section>
            {/* ETA cards assume the SLA clock starts at order placement — not true for MUSE Pay, which doesn't ship until paid off. */}
            {!musePay &&
              shipments.map((shipment, index) => (
                <Section
                  key={`${shipment.type}-${index}`}
                  style={{
                    backgroundColor: colors.creamDeep,
                    borderRadius: 0,
                    padding: "16px",
                    marginTop: index ? "10px" : 0,
                  }}
                  bgcolor={colors.creamDeep}
                  className="em-bg-soft"
                >
                  <Row>
                    <Column style={{ width: "56px", verticalAlign: "top" }}>
                      <IconSquare src={icons.calendar} alt="Estimated delivery" />
                    </Column>
                    <Column style={{ verticalAlign: "top", paddingLeft: "12px" }}>
                      {mixed ? <Text style={{ ...textStyle, color: colors.muted, fontSize: "12px", fontWeight: "bold", letterSpacing: "0.05em", margin: "0 0 5px" }}>{(shipment.label || `Shipment ${index + 1} of ${shipments.length}`).toUpperCase()}</Text> : null}
                      <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", margin: 0 }}>{shipment.type === "nzstock" ? "NZ Stock" : "International Stock"}</Text>
                      <Text style={{ ...textStyle, fontSize: "15px", fontWeight: "bold", color: colors.black, margin: "5px 0 0" }}>{formatEta(createdAt, shipment.type)}</Text>
                    </Column>
                  </Row>
                </Section>
              ))}
            {billingAddressLines ? (
              <Section style={{ ...softCardStyle, marginTop: "10px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
                <Text style={{ ...textStyle, color: colors.muted, fontSize: "12px", fontWeight: "bold", letterSpacing: "0.05em", margin: "0 0 8px" }}>BILLING ADDRESS</Text>
                <AddressLines lines={billingAddressLines} phone={billingPhone} />
              </Section>
            ) : null}
          </Section>

          {/* ============== WHAT HAPPENS NEXT — skipped for MUSE Pay; nothing ships until the order is paid off, so this timeline would be misleading ============== */}
          {!musePay &&
            shipments.map((shipment, index) => (
              <Section key={`timeline-${shipment.type}-${index}`} style={cardStyle}>
                <Heading as="h2" className="order-section-title" style={cardTitleStyle}>
                  WHAT HAPPENS NEXT{mixed ? ` — ${(shipment.label || `Shipment ${index + 1}`).toUpperCase()}` : ""}
                </Heading>
                <Timeline type={shipment.type} />
              </Section>
            ))}

          {/* ============== NEED HELP ============== */}
          <Section style={{ ...cardStyle, marginTop: "22px" }}>
            <Heading as="h2" className="order-section-title" style={cardTitleStyle}>NEED HELP WITH YOUR ORDER?</Heading>

            {!musePay ? (
              <Row style={{ backgroundColor: colors.creamDeep, borderRadius: 0, marginBottom: "10px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
                  <Column style={{ width: "58px", padding: "13px 0 13px 14px", verticalAlign: "middle" }}>
                    <IconSquare src={icons.track} alt="Track order" />
                  </Column>
                  <Column style={{ padding: "13px 14px", verticalAlign: "middle" }}>
                    <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", color: colors.black, margin: 0 }}><OrderEmailLink href={trackingUrl} style={{ color: "inherit", textDecoration: "none", display: "block" }}>Track order →</OrderEmailLink></Text>
                    <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", margin: "2px 0 0" }}><OrderEmailLink href={trackingUrl} style={{ color: "inherit", textDecoration: "none", display: "block" }}>View shipping status</OrderEmailLink></Text>
                  </Column>
                </Row>
            ) : null}
            <Row style={{ backgroundColor: colors.creamDeep, borderRadius: 0, marginBottom: "16px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
                <Column style={{ width: "58px", padding: "13px 0 13px 14px", verticalAlign: "middle" }}>
                  <IconSquare src={icons.chat} alt="Contact support" />
                </Column>
                <Column style={{ padding: "13px 14px", verticalAlign: "middle" }}>
                  <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", color: colors.black, margin: 0 }}><OrderEmailLink href="mailto:support@musenz.com" style={{ color: "inherit", textDecoration: "none", display: "block" }}>Contact support →</OrderEmailLink></Text>
                  <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", margin: "2px 0 0" }}><OrderEmailLink href="mailto:support@musenz.com" style={{ color: "inherit", textDecoration: "none", display: "block" }}>We respond within 24h</OrderEmailLink></Text>
                </Column>
              </Row>

            <Section style={{ backgroundColor: colors.creamDeep, borderRadius: 0, padding: "14px 16px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
              <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", lineHeight: "1.65", margin: 0 }}>
                <OrderEmailStrong style={{ color: colors.black }}>30-day returns.</OrderEmailStrong>{" "}
                {musePay
                  ? "Apply from the date your order ships — not from today."
                  : (
                    <>
                      Unworn, tags intact, full refund.{" "}
                      <OrderEmailLink href="https://musenz.com/returns" style={{ color: colors.text, fontWeight: "bold" }}>Start a return</OrderEmailLink>
                    </>
                  )}
              </Text>
              <Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", lineHeight: "1.65", margin: "13px 0 0", paddingTop: "13px", borderTop: `1px solid ${colors.border}` }}>
                {musePay ? (
                  <>
                    <OrderEmailStrong style={{ color: colors.black }}>Need to change your payment method or cancel?</OrderEmailStrong> Email{" "}
                    <OrderEmailLink href="mailto:support@musenz.com" style={{ color: colors.text, fontWeight: "bold" }}>support@musenz.com</OrderEmailLink>{" "}
                    with order #{displayId} and we'll sort it out before your next payment date.
                  </>
                ) : (
                  <>
                    <OrderEmailStrong style={{ color: colors.black }}>Need to cancel or change your order?</OrderEmailStrong> Email{" "}
                    <OrderEmailLink href="mailto:support@musenz.com" style={{ color: colors.text, fontWeight: "bold" }}>support@musenz.com</OrderEmailLink>{" "}
                    as soon as possible — we can usually amend or cancel orders that haven't been packed yet.
                  </>
                )}
              </Text>
            </Section>
          </Section>

          {/* ============== THANK YOU ============== */}
          <Section style={{ ...cardStyle, padding: "30px 24px", textAlign: "center" }}>
            <Text style={{ ...textStyle, fontSize: "15px", fontWeight: "bold", color: colors.black, margin: "0 0 7px" }}>Thanks for backing MUSE.</Text>
            <Text style={{ ...textStyle, color: colors.muted, fontSize: "13px", lineHeight: "1.65", margin: 0 }}>
              Sourced, inspected, and shipped to NZ — backed by our 30-day money-back guarantee.
            </Text>
          </Section>

          <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", textAlign: "center", margin: "6px 0 0" }}>Confirmation sent to {customerEmail}</Text>
        </Container>

        {/* ============== FOOTER ============== */}
        <Section style={{ backgroundColor: colors.black, padding: "40px 32px 28px", marginTop: "22px", textAlign: "center" }} bgcolor={colors.black} className="em-bg-dark">
          <Container style={{ maxWidth: "480px", margin: "0 auto" }}>
            <Section style={{ textAlign: "center", marginBottom: "20px" }}>
              <Img src={logoUrl} width="140" alt="MUSE" style={{ margin: "0 auto 18px", maxWidth: "140px", width: "100%" }} />
            </Section>
            <Text style={{ ...textStyle, fontSize: "14px", color: "#A9A89C", lineHeight: "1.5", textAlign: "center", margin: "0 auto 20px", maxWidth: "420px" }}>
              An online store for footwear, apparel, and everyday essentials. Shop current products with tracked delivery, and local support.
            </Text>

            <Section style={{ textAlign: "center", marginBottom: "20px" }}>
              <SocialIcon href="https://instagram.com/muse.nz" src="https://musenz.com/email-icons/social-instagram-transparent.png" alt="MUSE on Instagram" />
              <SocialIcon href="https://facebook.com/muse.nz.2025" src="https://musenz.com/email-icons/social-facebook-transparent.png" alt="MUSE on Facebook" />
            </Section>

            <Text style={{ fontSize: "14px", lineHeight: "1.9", textAlign: "center", margin: "0 0 16px" }}>
              <OrderEmailLink href="https://musenz.com/faq" style={{ color: "#F7F6EC", fontSize: "12px", fontWeight: 600, textDecoration: "underline" }}>FAQ</OrderEmailLink><OrderEmailSpan style={{ color: "#A9A89C" }}> · </OrderEmailSpan>
              <OrderEmailLink href={trackingUrl} style={{ color: "#F7F6EC", fontSize: "12px", fontWeight: 600, textDecoration: "underline" }}>TRACK ORDER</OrderEmailLink><OrderEmailSpan style={{ color: "#A9A89C" }}> · </OrderEmailSpan>
              <OrderEmailLink href="mailto:support@musenz.com" style={{ color: "#F7F6EC", fontSize: "12px", fontWeight: 600, textDecoration: "underline" }}>CONTACT US</OrderEmailLink><OrderEmailSpan style={{ color: "#A9A89C" }}> · </OrderEmailSpan>
              <OrderEmailLink href="https://musenz.com/store?utm_source=muse_email&utm_medium=email&utm_campaign=order_confirmation" style={{ color: "#F7F6EC", fontSize: "12px", fontWeight: 600, textDecoration: "underline" }}>SHOP ALL</OrderEmailLink>
            </Text>
            <Text style={{ fontSize: "11px", lineHeight: "24px", color: "#A9A89C", margin: "0 0 6px" }}>Auckland, New Zealand</Text>
            <Text style={{ fontSize: "11px", lineHeight: "24px", color: "#A9A89C", margin: "0 0 6px" }}>
              © {new Date(createdAt).getFullYear()} MUSE NZ. All rights reserved.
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
