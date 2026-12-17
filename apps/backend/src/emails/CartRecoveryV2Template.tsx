import * as React from "react"
import { Body, Container, Html, Img, Section, Text, OrderEmailHead, OrderEmailHeader, OrderEmailButton, OrderEmailLink } from "./OrderEmailDesign"
import { colors, FONT_STACK, DISPLAY_FONT_STACK, formatMoney } from "./order-email-theme"
import copy from "./christmas-welcome-content.json"
import type { AbandonedCartSnapshot } from "../lib/abandoned-cart-email"
import { offerValue } from "../lib/cart-recovery-offer"

const footerSource = copy.welcome_offer_delivery.html
const footerStart = footerSource.lastIndexOf('<tr><td class="pad" bgcolor="#0A0A0A"')
const footerEnd = footerSource.indexOf('</td></tr>', footerStart)
const footer = footerSource.slice(footerSource.indexOf('>', footerSource.indexOf('<td', footerStart)) + 1, footerEnd)
const escape = (s: string) => s.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
export function CartRecoveryV2Template({ snapshot, sequence, recoveryUrl, unsubscribeUrl }: { snapshot: AbandonedCartSnapshot; sequence: number; recoveryUrl: string; unsubscribeUrl: string }) {
  const offer = snapshot.recovery_offer
  const mystery = snapshot.recovery_assignment?.offer_framing === "mystery"
  const heading = sequence === 1 ? "YOUR ORDER IS READY TO SHIP 📦" : sequence === 3 ? "YOUR CART IS STILL SAVED 📦" : "Should we keep this open?"
  const font = { fontFamily: FONT_STACK, fontSize: "17px", lineHeight: "26px", color: colors.text }
  const items = snapshot.items.filter(i => !/^shipping protection$/i.test(i.title))
  const footerHtml = footer.replaceAll('{{ asset_base_url }}', 'https://musenz.com/email-assets/christmas-2026').replaceAll('{{ unsubscribe_url }}', escape(unsubscribeUrl))
  return <Html lang="en-NZ"><OrderEmailHead /><Body className="em-bg-page" style={{ backgroundColor: colors.cream, margin: 0 }}>
    <OrderEmailHeader />
    <Container className="order-content" style={{ margin: "0 auto", padding: "24px 20px", maxWidth: "600px", width: "100%", boxSizing: "border-box" }}>
      <Text style={{ ...font, textAlign: "center", fontWeight: 700 }}>{heading}</Text>
      {items.map(item => <Section key={item.id} style={{ textAlign: "center", padding: "12px 0 24px" }}>
        {item.thumbnail ? <OrderEmailLink href={recoveryUrl}><Img src={item.thumbnail} alt={item.title} width="200" style={{ margin: "0 auto 12px", width: "200px", maxWidth: "100%", height: "auto" }} /></OrderEmailLink> : null}
        <Text style={{ ...font, margin: "0 0 8px", fontWeight: 700 }}><OrderEmailLink href={recoveryUrl} style={{ color: colors.text, textDecoration: "underline" }}>{item.title}</OrderEmailLink></Text>
        <Text style={{ ...font, margin: 0 }}>{item.variantTitle} · Qty {item.quantity}</Text>
        <Text style={{ ...font, margin: "8px 0 0", fontWeight: 700 }}>{formatMoney(item.unitPrice * item.quantity, snapshot.currency_code)}</Text>
      </Section>)}
      {sequence === 3 && offer ? <Text style={{ ...font, fontFamily: DISPLAY_FONT_STACK, fontSize: "36px", lineHeight: "40px", fontWeight: 700, textAlign: "center" }}>{mystery ? "We dropped a mystery discount in your cart, click to reveal it." : `${offerValue(offer)} off your first qualifying order of ${formatMoney(offer.minimum_spend, offer.currency_code)} or more.`}</Text> : null}
      {sequence === 3 && !offer ? <Text style={{ ...font, textAlign: "center" }}>Questions about sizing or delivery? Reply to this email and we’ll help.</Text> : null}
      <Section style={{ textAlign: "center", padding: "8px 0 16px" }}><OrderEmailButton href={recoveryUrl}>{sequence === 3 && offer ? mystery ? "REVEAL MY OFFER" : "USE MY CODE" : "COMPLETE MY ORDER"}</OrderEmailButton></Section>
      {offer && sequence !== 3 ? <Text style={{ ...font, textAlign: "center" }}>P.S. Your {offer.code} code still works. {offerValue(offer)} off your first qualifying order of {formatMoney(offer.minimum_spend, offer.currency_code)} or more.</Text> : null}
      {offer ? <Text style={{ ...font, textAlign: "center", fontSize: "14px", lineHeight: "21px" }}>Expires {new Date(offer.expires_at).toLocaleString("en-NZ", { timeZone: "Pacific/Auckland", dateStyle: "medium", timeStyle: "short" })} NZ time. Use your code once. We don’t combine it with other offers.</Text> : null}
    </Container>
    <Section bgcolor={colors.black} style={{ backgroundColor: colors.black, padding: "32px 24px", textAlign: "center" }}><div dangerouslySetInnerHTML={{ __html: footerHtml }} /></Section>
  </Body></Html>
}
