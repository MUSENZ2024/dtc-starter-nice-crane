import { marketingDestination, trackCampaignHtml, validMarketingSignature } from "../marketing-tracking"

describe("campaign tracking", () => {
  beforeEach(() => {
    process.env.MARKETING_TOKEN_SECRET = "test-only-tracking-secret"
    process.env.MEDUSA_BACKEND_URL = "https://backend.example.test"
  })
  it("instruments store links, preserves consent links and adds an open pixel", () => {
    const html = trackCampaignHtml('<html><body><a href="https://musenz.com/store?sort=latest&amp;page=2">Shop</a><a href="https://musenz.com/marketing/unsubscribe?token=abc">Unsubscribe</a><a href="mailto:hello@musenz.com">Email</a></body></html>', "test-token-12345678901234567890", "summer-edit")
    expect(html).toContain("kind=click")
    expect(html).toContain('href="https://musenz.com/marketing/unsubscribe?token=abc"')
    expect(html).toContain('href="mailto:hello@musenz.com"')
    expect(html).toContain("kind=open")
    const tracked = new URL(html.match(/href="([^"]+)"/)![1].replaceAll("&amp;", "&"))
    const url = tracked.searchParams.get("url")!
    expect(new URL(url).searchParams.get("page")).toBe("2")
    expect(new URL(url).searchParams.get("utm_campaign")).toBe("summer-edit")
    expect(validMarketingSignature("test-token-12345678901234567890", url, tracked.searchParams.get("sig")!)).toBe(true)
    expect(validMarketingSignature("another-token", url, tracked.searchParams.get("sig")!)).toBe(false)
    expect(validMarketingSignature("test-token-12345678901234567890", url + "x", tracked.searchParams.get("sig")!)).toBe(false)
  })
  it("tracks unquoted external anchors while leaving data-href attributes alone", () => {
    const html = trackCampaignHtml('<a href=https://www.instagram.com/muse.nz/>Social</a><a data-href="https://musenz.com/store" href="mailto:hello@musenz.com">Email</a>', "test-token-12345678901234567890", "summer-edit")
    expect(html).toContain("kind=click")
    expect(html).toContain('data-href="https://musenz.com/store" href="mailto:hello@musenz.com"')
  })
  it("rejects unsafe and credential-bearing redirects", () => {
    for (const url of ["javascript:alert(1)", "http://musenz.com", "https://user:password@musenz.com"]) expect(marketingDestination(url)).toBeNull()
    expect(marketingDestination("https://musenz.com/products/shoe")).not.toBeNull()
    expect(marketingDestination("https://www.instagram.com/muse.nz/")).not.toBeNull()
  })
})
