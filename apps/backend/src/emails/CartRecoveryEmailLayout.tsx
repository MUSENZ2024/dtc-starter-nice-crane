import type { ReactNode } from "react"
import {
  Body, Container, Heading, Html, Img, Preview, Section, Text,
  OrderEmailHead, OrderEmailHeader, OrderEmailButton, OrderEmailCell, OrderEmailLink,
} from "./OrderEmailDesign"
import { bgcolor, colors, DISPLAY_FONT_STACK, FONT_STACK, icons, logoUrl } from "./order-email-theme"

export const cartText = { fontFamily: FONT_STACK, color: colors.text, fontSize: "17px", lineHeight: "26px" }
export const cartSectionTitle = { fontFamily: DISPLAY_FONT_STACK, color: colors.text, fontSize: "30px", fontWeight: 700, lineHeight: "34px", margin: "0 0 16px" }

export function CartRecoveryAction({ href, label }: { href: string; label: string }) {
  return <Section style={{ textAlign: "center", padding: "8px 0 24px" }}>
    <OrderEmailButton href={href}>{label}</OrderEmailButton>
  </Section>
}

export function CartRecoveryEmailLayout({ preview, label, heading, intro, recoveryUrl, actionLabel, children }: {
  preview: string; label: string; heading: string; intro?: ReactNode;
  recoveryUrl: string; actionLabel: string; children: ReactNode;
}) {
  return <Html lang="en-NZ">
    <OrderEmailHead />
    <Preview>{preview}</Preview>
    <Body className="em-bg-page" style={{ margin: 0, padding: 0, backgroundColor: colors.cream, colorScheme: "light dark" }}>
      <table width="100%" role="presentation" cellPadding="0" cellSpacing="0" bgcolor={colors.cream} className="em-bg-page" style={{ backgroundColor: colors.cream }}><tbody><tr><OrderEmailCell>
        <OrderEmailHeader />
        <Container className="order-content" style={{ margin: "0 auto", padding: "32px 40px", boxSizing: "border-box" }}>
          <Section style={{ textAlign: "center", padding: "0 0 24px" }}>
            <Text style={{ ...cartText, color: colors.green, fontSize: "12px", lineHeight: "16px", fontWeight: 600, letterSpacing: "0.06em", margin: "0 0 16px" }}>{label}</Text>
            <Heading as="h1" className="order-hero" style={{ fontFamily: DISPLAY_FONT_STACK, color: colors.text, fontSize: "40px", lineHeight: "44px", fontWeight: 700, margin: "0 0 16px" }}>{heading}</Heading>
            {intro ? <Text style={{ ...cartText, color: colors.muted, margin: "0 0 24px" }}>{intro}</Text> : null}
            <OrderEmailButton href={recoveryUrl}>{actionLabel}</OrderEmailButton>
          </Section>
          {children}
        </Container>
        <Section bgcolor={colors.black} style={{ backgroundColor: colors.black, padding: "32px 20px", textAlign: "center" }}>
          <Container style={{ margin: "0 auto" }}>
            <Img src={logoUrl} width="140" alt="MUSE NZ" style={{ margin: "0 auto 16px", maxWidth: "100%", height: "auto" }} />
            <Text style={{ fontFamily: FONT_STACK, color: colors.cream, fontSize: "14px", lineHeight: "21px", margin: "0 0 12px" }}>
              <OrderEmailLink href="mailto:support@musenz.com" style={{ color: colors.cream, textDecoration: "underline" }}>Need help? Contact MUSE</OrderEmailLink>
            </Text>
            <table role="presentation" align="center" cellPadding="0" cellSpacing="0"><tbody><tr>
              {[["https://instagram.com/muse.nz", icons.instagram, "Instagram"], ["https://facebook.com/muse.nz.2025", icons.facebook, "Facebook"]].map(([href, src, alt]) => <OrderEmailCell key={alt} {...bgcolor(colors.black)} style={{ backgroundColor: colors.black, width: "44px", height: "44px", textAlign: "center" }}>
                <OrderEmailLink href={href} style={{ display: "block", padding: "13px" }}><Img src={src} alt={alt} width="18" height="18" /></OrderEmailLink>
              </OrderEmailCell>)}
            </tr></tbody></table>
            <Text style={{ fontFamily: FONT_STACK, color: "#9C9892", fontSize: "12px", lineHeight: "18px", margin: "12px 0 0" }}>MUSE NZ · Auckland, New Zealand</Text>
          </Container>
        </Section>
      </OrderEmailCell></tr></tbody></table>
    </Body>
  </Html>
}
