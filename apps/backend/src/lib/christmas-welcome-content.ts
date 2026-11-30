import copy from "../emails/christmas-welcome-content.json"
import type { WelcomeEmailProps } from "../emails/MarketingWelcomeTemplate"

export const CHRISTMAS_WELCOME_COPY = copy
const escapeHtml = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;")
export function christmasWelcomeContent(props: WelcomeEmailProps): { subject: string; html?: string; text: string } | null {
  const item = copy[props.templateKey as keyof typeof copy]
  if (!item) return null
  const shop = new URL(props.shopUrl)
  if (!["https:", "http:"].includes(shop.protocol)) throw new Error("Invalid storefront URL")
  const values: Record<string, string> = { first_name: props.firstName?.trim() || "there", code: props.code, expires_at: props.expiresAt, unsubscribe_url: props.unsubscribeUrl, asset_base_url: `${shop.origin}/email-assets/christmas-2026` }
  if (!values.code || !values.expires_at || !values.unsubscribe_url) throw new Error("Welcome offer details are missing")
  const merge = (source: string, html: boolean) => source.replace(/{{\s*(\w+)\s*}}/g, (_, key: string) => {
    if (!(key in values)) throw new Error(`Unknown welcome merge field: ${key}`)
    return html ? escapeHtml(values[key]) : values[key]
  })
  const text = merge(item.text, false).replaceAll("https://musenz.com", shop.origin)
  return { subject: item.subject, text, ...(item.html ? { html: merge(item.html, true).replaceAll("https://musenz.com", shop.origin) } : {}) }
}
