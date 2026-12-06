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

export type ManualOrderUpdateKey =
  | "order_confirmation"
  | "order_edited"
  | "order_invoice"
  | "order_payment_receipt"
  | "order_link"
  | "payment_reminder"
  | "payment_error"
  | "pending_payment_success"
  | "refund_update"
  | "order_cancelled"
  | "delivery_address_update"
  | "shipping_update"
  | "out_for_delivery"
  | "delivered"
  | "ready_for_pickup"
  | "picked_up_by_customer"
  | "order_out_for_local_delivery"
  | "order_locally_delivered"
  | "order_missed_local_delivery"
  | "return_created"
  | "return_received"
  | "return_approved"
  | "return_declined"
  | "store_credit_issued"
  | "gift_card_created"
  | "customer_account_invite"
  | "customer_account_welcome"
  | "customer_password_reset"
  | "contact_customer"
  | "customer_email_change_confirmation"

export type ManualOrderUpdateProps = {
  templateKey: ManualOrderUpdateKey
  customerName: string
  customerEmail: string
  displayId: string
  currencyCode: string
  shippingMethodLabel: string
  addressLines: string[]
  phone?: string | null
  items: EmailItem[]
  subtotal: number
  shippingTotal: number
  shippingProtectionAmount?: number
  discountTotal?: number
  taxTotal: number
  total: number
  note?: string | null
}

export const MANUAL_ORDER_UPDATE_TEMPLATES: Record<
  ManualOrderUpdateKey,
  {
    label: string
    subject: string
    eyebrow: string
    heading: string
    intro: string
    detail: string
    ctaLabel?: string
  }
> = {
  order_confirmation: {
    label: "Order confirmation",
    subject: "MUSE NZ: Order Confirmation",
    eyebrow: "ORDER CONFIRMED",
    heading: "Your order is confirmed.",
    intro: "Thanks {name}, we've got your order.",
    detail: "Your order details are shown below. If anything looks off, reply to this email and we will help.",
    ctaLabel: "View order",
  },
  order_edited: {
    label: "Order edited",
    subject: "MUSE NZ: Your order has been updated",
    eyebrow: "ORDER UPDATED",
    heading: "Your order has been updated.",
    intro: "Thanks {name}, we have made a change to your order.",
    detail: "The latest order details are shown below. If anything looks off, reply to this email and we will help.",
    ctaLabel: "View order",
  },
  order_invoice: {
    label: "Order invoice",
    subject: "MUSE NZ: Invoice for your order",
    eyebrow: "ORDER INVOICE",
    heading: "Your order invoice is ready.",
    intro: "Hi {name}, here is the invoice update for your order.",
    detail: "The latest order totals, delivery details, and items are shown below for your records.",
  },
  order_payment_receipt: {
    label: "Order payment receipt",
    subject: "MUSE NZ: Payment receipt for your order",
    eyebrow: "PAYMENT RECEIPT",
    heading: "Your payment has been received.",
    intro: "Thanks {name}, your payment has been received.",
    detail: "We have included the current order summary and delivery details below.",
  },
  order_link: {
    label: "Order link",
    subject: "MUSE NZ: Your order link",
    eyebrow: "ORDER LINK",
    heading: "Here is your order link.",
    intro: "Hi {name}, we are sending through a fresh link for your order.",
    detail: "Use the details below to confirm everything still looks right. Reply here if you need anything changed.",
  },
  payment_reminder: {
    label: "Payment reminder",
    subject: "MUSE NZ: Payment reminder for your order",
    eyebrow: "PAYMENT REMINDER",
    heading: "A payment is still pending.",
    intro: "Hi {name}, your order is waiting on payment.",
    detail: "Once payment is complete, we can keep your order moving. Reply here if you need a hand.",
    ctaLabel: "View order",
  },
  payment_error: {
    label: "Payment issue",
    subject: "MUSE NZ: Payment issue with your order",
    eyebrow: "PAYMENT ISSUE",
    heading: "We could not process your payment.",
    intro: "Hi {name}, there was an issue processing payment for your order.",
    detail: "Please check your payment details or reply to this email and we will help sort it quickly.",
    ctaLabel: "View order",
  },
  pending_payment_success: {
    label: "Pending payment success",
    subject: "MUSE NZ: Your payment has been processed",
    eyebrow: "PAYMENT PROCESSED",
    heading: "Your payment has gone through.",
    intro: "Thanks {name}, your pending payment has now been processed.",
    detail: "Your order is moving again. The latest order details are included below.",
  },
  refund_update: {
    label: "Refund update",
    subject: "MUSE NZ: Refund update for your order",
    eyebrow: "REFUND UPDATE",
    heading: "Your refund has been updated.",
    intro: "Hi {name}, we have an update about your refund.",
    detail: "Refund timing can depend on your bank or card provider. The order details are included below for reference.",
  },
  order_cancelled: {
    label: "Order cancelled",
    subject: "MUSE NZ: Your order has been cancelled",
    eyebrow: "ORDER CANCELLED",
    heading: "Your order has been cancelled.",
    intro: "Hi {name}, your order has been cancelled.",
    detail: "If this does not look right, reply to this email and we will check it for you.",
  },
  delivery_address_update: {
    label: "Delivery or address update",
    subject: "MUSE NZ: Delivery update for your order",
    eyebrow: "DELIVERY UPDATE",
    heading: "Your delivery details have been updated.",
    intro: "Thanks {name}, we have updated your delivery details.",
    detail: "The current delivery address and order summary are shown below. Reply here if anything needs another look.",
    ctaLabel: "View order",
  },
  shipping_update: {
    label: "Shipping update",
    subject: "MUSE NZ: Shipping update for your order",
    eyebrow: "SHIPPING UPDATE",
    heading: "We have a shipping update.",
    intro: "Hi {name}, there is an update on your delivery.",
    detail: "The current shipping method, delivery address, and order summary are shown below.",
  },
  out_for_delivery: {
    label: "Out for delivery",
    subject: "MUSE NZ: Your order is out for delivery",
    eyebrow: "OUT FOR DELIVERY",
    heading: "Your order is out for delivery.",
    intro: "Hi {name}, your order is on its way to you today.",
    detail: "Keep an eye out for the courier. If delivery needs a signature, they may leave collection instructions if no one is home.",
  },
  delivered: {
    label: "Delivered",
    subject: "MUSE NZ: Your order has been delivered",
    eyebrow: "DELIVERED",
    heading: "Your order has been delivered.",
    intro: "Hi {name}, your order has been marked as delivered.",
    detail: "If it is not with you, check around your delivery address first, then reply here and we will help.",
  },
  ready_for_pickup: {
    label: "Ready for pickup",
    subject: "MUSE NZ: Your order is ready for pickup",
    eyebrow: "READY FOR PICKUP",
    heading: "Your order is ready for pickup.",
    intro: "Hi {name}, your order is ready to be collected.",
    detail: "The order summary is below. Reply here if you need pickup details resent or need someone else to collect.",
  },
  picked_up_by_customer: {
    label: "Picked up by customer",
    subject: "MUSE NZ: Your order has been picked up",
    eyebrow: "PICKED UP",
    heading: "Your order has been picked up.",
    intro: "Thanks {name}, your order has now been collected.",
    detail: "We have included the order summary below for your records.",
  },
  order_out_for_local_delivery: {
    label: "Order out for local delivery",
    subject: "MUSE NZ: Your order is out for local delivery",
    eyebrow: "LOCAL DELIVERY",
    heading: "Your order is out for delivery.",
    intro: "Hi {name}, your order is out with local delivery.",
    detail: "The delivery address and order summary are shown below. Reply here if anything looks wrong.",
  },
  order_locally_delivered: {
    label: "Order locally delivered",
    subject: "MUSE NZ: Your order has been delivered",
    eyebrow: "LOCAL DELIVERY",
    heading: "Your order has been delivered.",
    intro: "Hi {name}, your local delivery has been completed.",
    detail: "If anything is not right with the delivery, reply here and we will check it for you.",
  },
  order_missed_local_delivery: {
    label: "Order missed local delivery",
    subject: "MUSE NZ: We missed you for delivery",
    eyebrow: "DELIVERY MISSED",
    heading: "We missed you for delivery.",
    intro: "Hi {name}, we could not complete delivery this time.",
    detail: "Reply to this email and we will help arrange the next step.",
  },
  return_created: {
    label: "Return created",
    subject: "MUSE NZ: Your return has been created",
    eyebrow: "RETURN CREATED",
    heading: "Your return has been created.",
    intro: "Hi {name}, we have created a return for your order.",
    detail: "Return details and the original order summary are included below for reference.",
  },
  return_received: {
    label: "Return received",
    subject: "MUSE NZ: We received your return",
    eyebrow: "RETURN RECEIVED",
    heading: "We have received your return.",
    intro: "Hi {name}, your return has arrived with us.",
    detail: "We will inspect it and update you once the next step is complete.",
  },
  return_approved: {
    label: "Return approved",
    subject: "MUSE NZ: Your return has been approved",
    eyebrow: "RETURN APPROVED",
    heading: "Your return has been approved.",
    intro: "Hi {name}, your return request has been approved.",
    detail: "We will process the next step from here. The original order details are included below.",
  },
  return_declined: {
    label: "Return declined",
    subject: "MUSE NZ: Return update for your order",
    eyebrow: "RETURN UPDATE",
    heading: "We have an update on your return.",
    intro: "Hi {name}, we have reviewed your return request.",
    detail: "The current decision is shown in the note above if added. Reply here if you want us to take another look.",
  },
  store_credit_issued: {
    label: "Store credit issued",
    subject: "MUSE NZ: Store credit has been issued",
    eyebrow: "STORE CREDIT",
    heading: "Your store credit is ready.",
    intro: "Hi {name}, store credit has been issued for your order.",
    detail: "We have included the related order details below for reference.",
  },
  gift_card_created: {
    label: "Gift card created",
    subject: "MUSE NZ: Your gift card is ready",
    eyebrow: "GIFT CARD",
    heading: "Your gift card is ready.",
    intro: "Hi {name}, your gift card has been created.",
    detail: "The related order details are included below. Reply here if you need the gift card details resent.",
  },
  customer_account_invite: {
    label: "Customer account invite",
    subject: "MUSE NZ: Create your MUSE account",
    eyebrow: "ACCOUNT INVITE",
    heading: "Your MUSE account invite is ready.",
    intro: "Hi {name}, we have sent an invite to create your MUSE account.",
    detail: "Creating an account makes it easier to check orders, delivery updates, and future purchases.",
  },
  customer_account_welcome: {
    label: "Customer account welcome",
    subject: "MUSE NZ: Welcome to your MUSE account",
    eyebrow: "ACCOUNT READY",
    heading: "Welcome to your MUSE account.",
    intro: "Hi {name}, your MUSE account is ready.",
    detail: "You can use it to keep track of your orders and delivery updates.",
  },
  customer_password_reset: {
    label: "Customer password reset",
    subject: "MUSE NZ: Reset your password",
    eyebrow: "PASSWORD RESET",
    heading: "Reset your MUSE password.",
    intro: "Hi {name}, we received a request to reset your password.",
    detail: "If this was not you, you can ignore this email or reply here and we will help.",
  },
  contact_customer: {
    label: "Contact customer",
    subject: "MUSE NZ: Update about your order",
    eyebrow: "MUSE UPDATE",
    heading: "A quick update from MUSE.",
    intro: "Hi {name}, we have an update about your order.",
    detail: "The latest order details are included below. Reply to this email if you need anything.",
  },
  customer_email_change_confirmation: {
    label: "Email change confirmation",
    subject: "MUSE NZ: Email address updated",
    eyebrow: "EMAIL UPDATED",
    heading: "Your email address has been updated.",
    intro: "Hi {name}, your email address has been updated.",
    detail: "Future order updates will be sent to the email address on this order.",
  },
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

export function OrderManualUpdateTemplate({
  templateKey,
  customerName,
  customerEmail,
  displayId,
  currencyCode,
  shippingMethodLabel,
  addressLines,
  phone,
  items,
  subtotal,
  shippingTotal,
  shippingProtectionAmount = 0,
  discountTotal = 0,
  taxTotal,
  total,
  note,
}: ManualOrderUpdateProps) {
  const template = MANUAL_ORDER_UPDATE_TEMPLATES[templateKey]
  const intro = template.intro.replace("{name}", customerName)

  return (
    <Html lang="en-NZ">
      <OrderEmailHead />
      <Preview>{template.subject}</Preview>
      <Body className="em-bg-page" style={{ backgroundColor: colors.creamDeep, margin: 0, padding: 0, colorScheme: "light dark" }}>
        <table width="100%" cellPadding="0" cellSpacing="0" role="presentation" bgcolor={colors.creamDeep} className="em-bg-page" style={{ backgroundColor: colors.creamDeep }}>
          <tr>
            <OrderEmailCell>
              <OrderEmailHeader />

              <Container className="order-content" style={{ maxWidth: "600px", width: "100%", margin: "0 auto", padding: "32px 40px", boxSizing: "border-box" }}>
                <Section style={{ textAlign: "center", padding: "0 0 34px" }}>
                  <Text style={{ ...textStyle, color: colors.green, fontSize: "11.5px", fontWeight: "bold", letterSpacing: "0.06em", margin: "0 0 18px" }}>
                    {template.eyebrow}
                  </Text>
                  <Heading as="h1" className="order-hero" style={{ ...textStyle, fontFamily: DISPLAY_FONT_STACK, fontWeight: 700, fontSize: "40px", lineHeight: "44px", letterSpacing: 0, margin: "0 0 18px" }}>
                    {template.heading}
                  </Heading>
                  <table cellPadding="0" cellSpacing="0" role="presentation" style={{ margin: "0 auto 22px" }}>
                    <tr>
                      <OrderEmailCell
                        {...bgcolor(colors.black)}
                        style={{
                          backgroundColor: colors.black,
                          borderRadius: 0,
                          padding: "12px 24px",
                          fontFamily: FONT_STACK,
                          fontSize: "13px",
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
                    {intro}
                  </Text>
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>UPDATE DETAILS</Heading>
                  <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.7", margin: "0 0 14px" }}>
                    {template.detail}
                  </Text>
                  {note ? (
                    <Section style={{ backgroundColor: colors.creamDeep, borderRadius: 0, padding: "18px", marginTop: "16px" }} bgcolor={colors.creamDeep} className="em-bg-soft">
                      <Text style={{ ...textStyle, color: colors.black, fontSize: "14px", fontWeight: "bold", margin: "0 0 7px" }}>
                        Note from MUSE
                      </Text>
                      <Text style={{ ...textStyle, color: colors.text, fontSize: "14px", lineHeight: "1.65", margin: 0 }}>
                        {note}
                      </Text>
                    </Section>
                  ) : null}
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
                    <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Subtotal</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(subtotal, currencyCode)}</Text></Column></Row>
                    <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Shipping — {shippingMethodLabel}</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0", color: shippingTotal ? colors.text : colors.green, fontWeight: shippingTotal ? "normal" : "bold" }}>{shippingTotal ? formatMoney(shippingTotal, currencyCode) : "Free"}</Text></Column></Row>
                    {shippingProtectionAmount > 0 ? <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>Shipping protection</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(shippingProtectionAmount, currencyCode)}</Text></Column></Row> : null}
                    {discountTotal > 0 ? <Row><Column><Text style={{ ...textStyle, color: colors.green, fontSize: "14px", margin: "7px 0" }}>Discount</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, color: colors.green, fontSize: "14px", margin: "7px 0" }}>-{formatMoney(discountTotal, currencyCode)}</Text></Column></Row> : null}
                    <Row><Column><Text style={{ ...textStyle, color: colors.muted, fontSize: "14px", margin: "7px 0" }}>GST included</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "14px", margin: "7px 0" }}>{formatMoney(taxTotal, currencyCode)}</Text></Column></Row>
                    <Row style={{ borderTop: `2px solid ${colors.black}` }}><Column><Text style={{ ...textStyle, fontSize: "17px", fontWeight: "bold", margin: "16px 0 0" }}>Total paid</Text></Column><Column style={{ textAlign: "right" }}><Text style={{ ...textStyle, fontSize: "17px", fontWeight: "bold", margin: "16px 0 0" }}>{formatMoney(total, currencyCode)}</Text></Column></Row>
                  </Section>
                </Section>

                <Section style={cardStyle} bgcolor={colors.white} className="em-bg-card">
                  <Heading as="h2" className="order-section-title" style={cardTitleStyle}>DELIVERING TO</Heading>
                  <AddressLines lines={addressLines} phone={phone} />
                </Section>

                <Section style={{ ...cardStyle, padding: "20px 22px", textAlign: "center" }}>
                  <Text style={{ ...textStyle, fontSize: "14px", fontWeight: "bold", color: colors.black, margin: "0 0 6px" }}>Need a hand?</Text>
                  <Text style={{ ...textStyle, color: colors.muted, fontSize: "13px", lineHeight: "1.65", margin: 0 }}>
                    Reply to this email and the MUSE team will help.
                  </Text>
                </Section>

                <Text style={{ ...textStyle, color: colors.muted, fontSize: "11.5px", textAlign: "center", margin: "6px 0 0" }}>
                  Update sent to {customerEmail}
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
