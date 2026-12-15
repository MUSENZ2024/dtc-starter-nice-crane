import * as React from "react"
// Jest uses classic JSX; production builds use the automatic runtime.
;(globalThis as any).React = React
import { renderAbandonedCartEmail, buildAbandonedCartRecoveryUrl, type AbandonedCartSnapshot } from "../abandoned-cart-email"

const snapshot: AbandonedCartSnapshot = {
  cart_id: "cart_preview", email: "preview@example.invalid", customer_name: "Taylor",
  segment: "first_time", checkout_stage: "checkout", currency_code: "nzd", total: 300,
  item_count: 2, free_shipping_qualified: false, free_shipping_remaining: 25,
  updated_at: "2026-12-16T00:00:00Z",
  items: [{ id: "item_preview", title: "Preview footwear", variantTitle: "EU 39", quantity: 2, unitPrice: 150, thumbnail: null }],
}

it.each([1, 2, 3] as const)("uses the new design and original recovery destination for cart email %s", async sequence => {
  const html = await renderAbandonedCartEmail(snapshot, sequence, "preview-token")
  expect(html).toContain("order-surface-paper")
  expect(html).toContain("prefers-color-scheme: dark")
  expect(html).toContain("https://musenz.com/api/email-fonts/barlow-condensed-700")
  expect(html).toContain(buildAbandonedCartRecoveryUrl(snapshot.cart_id, "preview-token"))
  expect(html).not.toMatch(/<a\b[^>]*>\s*<table/i)
  expect(html).not.toContain("ORDER CONFIRMED")
})

it("preserves product quantities and money without cent conversion", async () => {
  const html = await renderAbandonedCartEmail(snapshot, 1, "preview-token")
  expect(html).toContain("Preview footwear")
  expect(html).toContain("EU 39")
  expect(html.replace(/<!--[\s\S]*?-->/g, "").replace(/\s+/g, " ")).toContain("Qty 2")
  expect(html).toContain("$300.00")
  expect(html).toContain("$25.00 away from free NZ delivery.")
})

it.each([1, 2, 3] as const)("keeps free-shipping conditions for email %s", async sequence => {
  const qualifying = await renderAbandonedCartEmail({ ...snapshot, free_shipping_qualified: true }, sequence, "preview-token")
  const remaining = await renderAbandonedCartEmail(snapshot, sequence, "preview-token")
  expect(qualifying).toContain(sequence === 2 ? "Your cart already qualifies for free NZ delivery." : "You’ve unlocked free NZ delivery.")
  expect(qualifying).not.toContain("$25.00")
  expect(remaining).toContain("$25.00")
})

it("keeps the personal first-time versus returning customer copy", async () => {
  const first = await renderAbandonedCartEmail(snapshot, 2, "preview-token")
  const returning = await renderAbandonedCartEmail({ ...snapshot, segment: "returning" }, 2, "preview-token")
  expect(first).toContain("returned within 30 days")
  expect(returning).not.toContain("returned within 30 days")
})

it("escapes customer and product text", async () => {
  const html = await renderAbandonedCartEmail({ ...snapshot, customer_name: '<script>alert(1)</script>', items: [{ ...snapshot.items[0], title: '<img src=x onerror=alert(1)>' }] }, 1, "preview-token")
  expect(html).not.toContain('<script>alert(1)</script>')
  expect(html).not.toContain('<img src=x onerror=alert(1)>')
  expect(html).toContain('&lt;script&gt;')
  expect(html).toContain('&lt;img')
})
