import { createHmac, timingSafeEqual } from "node:crypto"

const secret = () => {
  const value = process.env.MARKETING_TOKEN_SECRET || process.env.JWT_SECRET
  if (!value) throw new Error("Marketing tracking requires MARKETING_TOKEN_SECRET or JWT_SECRET")
  return value
}
const signature = (token: string, url: string) => createHmac("sha256", secret()).update(`${token}\n${url}`).digest("hex")
export const marketingDestination = (value: string) => {
  try {
    const url = new URL(value)
    return url.protocol === "https:" && !url.username && !url.password ? url : null
  } catch { return null }
}
export const validMarketingSignature = (token: string, url: string, supplied: string) => {
  if (!/^[a-f0-9]{64}$/.test(supplied)) return false
  return timingSafeEqual(Buffer.from(signature(token, url)), Buffer.from(supplied))
}
const attribute = (value: string) => value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("'", "&#39;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")

export const trackCampaignHtml = (html: string, token: string, campaign: string) => {
  const origin = process.env.MEDUSA_BACKEND_URL
  if (!origin) throw new Error("MEDUSA_BACKEND_URL must be configured for email tracking")
  const base = `${origin.replace(/\/$/, "")}/marketing/track/${encodeURIComponent(token)}`
  const tracked = html.replace(/(<a\b[^>]*?\s+href\s*=\s*)(?:(["'])(.*?)\2|([^\s>]+))/gi, (match, prefix, sourceQuote, quotedHref, bareHref) => {
    const quote = sourceQuote || '"'
    const href = quotedHref ?? bareHref
    const decoded = href.replaceAll("&amp;", "&").replaceAll("&#38;", "&")
    const url = marketingDestination(decoded.startsWith("/") ? `${process.env.STOREFRONT_URL || "https://musenz.com"}${decoded}` : decoded)
    // Consent/preferences links must remain direct and must not count as engagement.
    if (!url || /\/marketing\/(unsubscribe|preferences|track)(\/|$)/i.test(url.pathname)) return match
    url.searchParams.set("utm_source", "muse_email")
    url.searchParams.set("utm_medium", "email")
    url.searchParams.set("utm_campaign", campaign)
    const destination = url.toString()
    return `${prefix}${quote}${attribute(`${base}?kind=click&url=${encodeURIComponent(destination)}&sig=${signature(token, destination)}`)}${quote}`
  })
  const pixel = `<img src="${attribute(`${base}?kind=open`)}" width="1" height="1" alt="" style="display:block;width:1px;height:1px;border:0" />`
  return /<\/body\s*>/i.test(tracked) ? tracked.replace(/<\/body\s*>/i, `${pixel}</body>`) : tracked + pixel
}

// Text-only emails have no open pixel. Preserve their MIME format while signing web links.
export const trackCampaignText = (text: string, token: string, campaign: string) => {
  const origin = process.env.MEDUSA_BACKEND_URL
  if (!origin) throw new Error("MEDUSA_BACKEND_URL must be configured for email tracking")
  return text.replace(/https:\/\/[^\s<>()]+/g, raw => {
    const suffix = raw.match(/[.,;!]+$/)?.[0] || ""
    const value = suffix ? raw.slice(0, -suffix.length) : raw
    const url = marketingDestination(value)
    if (!url) return raw
    if (/\/marketing\/(unsubscribe|preferences)(\/|$)/i.test(url.pathname)) {
      url.searchParams.set("message_token", token)
      return url.toString() + suffix
    }
    if (/\/marketing\/track(\/|$)/i.test(url.pathname)) return raw
    url.searchParams.set("utm_source", "muse_email")
    url.searchParams.set("utm_medium", "email")
    url.searchParams.set("utm_campaign", campaign)
    const destination = url.toString()
    return `${origin.replace(/\/$/, "")}/marketing/track/${encodeURIComponent(token)}?kind=click&url=${encodeURIComponent(destination)}&sig=${signature(token, destination)}${suffix}`
  })
}
export const prepareTrackedContent = (content: { subject: string; html?: string; text?: string }, token: string, campaign: string) => {
  if (!content.html && !content.text) throw new Error("Email requires HTML or plain text")
  return { subject: content.subject, ...(content.html ? { html: trackCampaignHtml(content.html, token, campaign).replace(/(href\s*=\s*)(["'])(https?:[^"']*\/marketing\/unsubscribe[^"']*)\2/gi, (_match, prefix, quote, value) => {
    const url = new URL(value.replaceAll("&amp;", "&"))
    url.searchParams.set("message_token", token)
    return `${prefix}${quote}${url.toString().replaceAll("&", "&amp;")}${quote}`
  }) } : {}), ...(content.text ? { text: trackCampaignText(content.text, token, campaign) } : {}) }
}
