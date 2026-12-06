import * as Email from "@react-email/components"
import { Children, isValidElement, type ComponentProps, type CSSProperties, type ReactNode } from "react"
const { Head } = Email
import { colors, DARK_MODE_OVERRIDE_STYLE, FONT_STACK, logoUrl } from "./order-email-theme"

const fontBase = process.env.MUSE_EMAIL_FONT_BASE_URL?.replace(/\/$/, "")
const fontUrl = (file: string) => fontBase
  ? `${fontBase}/${file}`
  : `https://musenz.com/api/email-fonts/${file.replace(/\.woff$/, "")}`

export function OrderEmailHead() {
  return <Head>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <meta name="supported-color-schemes" content="light dark" />
    <style>{[
      ...[400, 600, 700].map(weight => `@font-face{font-family:Barlow;font-style:normal;font-weight:${weight};mso-font-alt:Arial;src:url(${fontUrl(`barlow-${weight}.woff`)}) format('woff');}`),
      `@font-face{font-family:'Barlow Condensed';font-style:normal;font-weight:700;mso-font-alt:Arial;src:url(${fontUrl("barlow-condensed-700.woff")}) format('woff');}`,
    ].join("\n")}</style>
    {/* Static markup only: emit an MSO conditional without changing send renderers. */}
    <style dangerouslySetInnerHTML={{ __html: "</style><!--[if mso]><style>table.order-content{width:600px!important;}table.order-footer{width:480px!important;}body,table,td,p,a,span,h1,h2{font-family:Arial,Helvetica,sans-serif!important;}</style><![endif]--><style>" }} />
    <style>{`${DARK_MODE_OVERRIDE_STYLE}
      @media only screen and (max-width:480px) {
        .order-content { padding:24px 20px !important; }
        .order-hero { font-size:32px !important; line-height:36px !important; }
        .order-section-title { font-size:26px !important; line-height:30px !important; }
      }
      @media only screen and (max-width:360px) {
        .order-item-row > tbody > tr > td { display:block!important; width:100%!important; padding-left:0!important; text-align:left!important; }
      }
      a { overflow-wrap:anywhere; }
    `}</style>
  </Head>
}

export function OrderEmailHeader() {
  const links = [
    ["Footwear", "https://musenz.com/categories/footwear"],
    ["Outerwear", "https://musenz.com/categories/outerwear"],
    ["NZ stock", "https://musenz.com/store?stock=nz-stock"],
    ["Clearance", "https://musenz.com/clearance"],
  ]
  return <Section className="em-bg-dark" bgcolor={colors.black} style={{ backgroundColor: colors.black, padding: "12px 12px 4px", textAlign: "center" }}>
    <Img src={logoUrl} width="160" alt="MUSE NZ" style={{ margin: "0 auto 4px", maxWidth: "100%", height: "auto" }} />
    <table role="presentation" cellPadding="0" cellSpacing="0" style={{ margin: "0 auto" }}><tbody><tr><OrderEmailCell style={{ textAlign: "center" }}>
      {links.map(([label, href]) => <OrderEmailLink key={label} href={href} style={{ display: "inline-block", padding: "0 8px", fontFamily: FONT_STACK, color: colors.cream, fontSize: "12px", fontWeight: 600, lineHeight: "36px", textDecoration: "underline" }}>{label}</OrderEmailLink>)}
    </OrderEmailCell></tr></tbody></table>
  </Section>
}

// Every coloured element receives a paired theme role, including inline links
// and table cells. This avoids light text on light nested panels in dark mode.
function themeProps({ style, className }: { style?: CSSProperties; className?: string }) {
  const text: Record<string, string> = {
    "#0a0a0a": "ink", "#6c6863": "muted", "#666666": "muted",
    "#999999": "muted", "#9c9892": "muted", "#a9a89c": "muted",
    "#f4f2ed": "light", "#f7f6ec": "light", "#c8d050": "accent",
    "#347349": "success", "#e1251b": "warning",
  }
  const surfaces: Record<string, string> = {
    "#f4f2ed": "paper", "#0a0a0a": "ink", "#e8ebd4": "soft",
    "#347349": "success", "#fff5f3": "warning",
  }
  const classes = [className]
  const foreground = text[String(style?.color).toLowerCase()]
  const background = surfaces[String(style?.backgroundColor).toLowerCase()]
  if (foreground) classes.push(`order-text-${foreground}`)
  if (background) classes.push(`order-surface-${background}`)
  if (style?.borderTop || style?.borderBottom || style?.border) classes.push("order-rule")
  return { className: classes.filter(Boolean).join(" ") || undefined }
}
export const Body = (props: ComponentProps<typeof Email.Body>) => <Email.Body {...props} style={{ fontFamily: FONT_STACK, ...props.style }} {...themeProps(props)} />
export const Column = (props: ComponentProps<typeof Email.Column>) => <Email.Column {...props} {...themeProps(props)} />
export const Heading = (props: ComponentProps<typeof Email.Heading>) => <Email.Heading {...props} {...themeProps(props)} />
export const Html = (props: ComponentProps<typeof Email.Html>) => <Email.Html {...props} {...themeProps(props)} />
export const Img = (props: ComponentProps<typeof Email.Img>) => <Email.Img {...props} {...themeProps(props)} />
export const Preview = (props: ComponentProps<typeof Email.Preview>) => <Email.Preview {...props} {...themeProps(props)} />
export const Row = (props: ComponentProps<typeof Email.Row>) => {
  const children = Children.toArray(props.children)
  const first = children[0]
  const item = isValidElement<{ style?: CSSProperties }>(first) && first.props.style?.width === "64px"
  return <Email.Row {...props} {...themeProps({ ...props, className: [props.className, item ? "order-item-row" : ""].filter(Boolean).join(" ") })} />
}
export const Section = (props: ComponentProps<typeof Email.Section>) => <Email.Section {...props} {...themeProps(props)} />
export const Text = (props: ComponentProps<typeof Email.Text>) => <Email.Text {...props} style={{ overflowWrap: "anywhere", ...props.style }} {...themeProps(props)} />
export const OrderEmailCell = (props: ComponentProps<"td">) => <td {...props} {...themeProps(props)} />
export const OrderEmailLink = (props: ComponentProps<"a">) => <a {...props} {...themeProps(props)} />
export const OrderEmailStrong = (props: ComponentProps<"strong">) => <strong {...props} {...themeProps(props)} />
export const OrderEmailSpan = (props: ComponentProps<"span">) => <span {...props} {...themeProps(props)} />

export function Container(props: ComponentProps<typeof Email.Container>) {
  const width = props.className?.includes("order-content") ? 600 : 480
  return <Email.Container {...props} width={width} style={{ ...props.style, width: "100%", maxWidth: `${width}px` }} {...themeProps({ ...props, className: props.className || "order-footer" })} />
}

export function OrderEmailButton({ href, children }: { href: string; children: ReactNode }) {
  return <table role="presentation" cellPadding="0" cellSpacing="0" align="center" style={{ margin: "0 auto" }}><tbody><tr>
    <OrderEmailCell {...{ bgcolor: colors.black }} style={{ backgroundColor: colors.black, textAlign: "center", padding: "0 24px" }}>
      <OrderEmailLink href={href} style={{ fontFamily: FONT_STACK, color: colors.cream, fontSize: "16px", fontWeight: 700, lineHeight: "52px", display: "inline-block", textDecoration: "none", textTransform: "uppercase" }}>{children}</OrderEmailLink>
    </OrderEmailCell>
  </tr></tbody></table>
}
