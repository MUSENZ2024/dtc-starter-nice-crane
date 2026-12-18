import * as React from "react"
;(globalThis as any).React = React
import { assignRecovery, nextCheckoutStep } from "../cart-recovery-policy"
import { renderRecoveryContent, recoverySubject, type AbandonedCartSnapshot } from "../abandoned-cart-email"
const base: AbandonedCartSnapshot = {
  updated_at: "2026-12-18T00:00:00Z", cart_id: "cart_0123456789", email: "preview@example.invalid", customer_name: "Taylor Example", segment: "first_time", checkout_stage: "checkout", currency_code: "nzd", total: 160, item_count: 1, free_shipping_qualified: false, free_shipping_remaining: 40,
  recovery_assignment: { version: 2, timing_minutes: 30, offer_framing: "mystery", experiment_id: "recovery-v2-factorial" },
  unsubscribe_url: "https://musenz.com/marketing/unsubscribe?token=test",
  items: [{ id: "item", title: "Selected shoe", variantTitle: "EU 39", quantity: 1, unitPrice: 160, thumbnail: "https://musenz.com/sample.jpg" }],
}
const offer = { code: "ACTUAL-CODE", amount: 20, amount_type: "fixed" as const, currency_code: "nzd", minimum_spend: 150, expires_at: "2027-01-01T00:00:00Z" }
it("assigns stable independent factorial groups without changing an existing offer", () => {
  expect(assignRecovery(" Test@Example.com ")).toEqual(assignRecovery("test@example.com"))
  const combinations = new Set(Array.from({ length: 200 }, (_, i) => { const a = assignRecovery(`${i}@example.invalid`); return `${a.timing_minutes}:${a.offer_framing}` }))
  expect(combinations.size).toBe(4)
})
it.each([1,3,4] as const)("links both product photo and name to the same recovery destination in stage %s", async sequence => {
  const { html } = await renderRecoveryContent(base, sequence, "token")
  const recovery = "https://musenz.com/nz/cart/recover/cart_0123456789?ac=token"
  expect(html!.match(new RegExp(recovery.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), "g"))!.length).toBeGreaterThanOrEqual(3)
  expect(html).toContain("Give us a shout")
  expect(html).toContain("TRACK ORDER")
  expect(html).not.toContain("sender_address")
})
it("renders Melissa’s personal note with labelled links and a text fallback", async () => {
  const content = await renderRecoveryContent(base, 2, "token")
  expect(content.html).toContain('>Finish my order →</a>')
  expect(content.html).toContain('>Unsubscribe</a>')
  expect(content.html).not.toMatch(/<img|<table|<button/i)
  expect(content.html).not.toMatch(/>https?:/)
  expect(content.html).toContain('href="https://musenz.com/nz/cart/recover/')
  expect(content.text).toContain("Melissa | Customer Relations")
  expect(content.text).toContain("https://musenz.com/nz/cart/recover/")
  expect(content.text).not.toContain("code still works")
  expect(content.text).not.toMatch(/<html|<img|<table/i)
})
it.each(["first_time", "returning"] as const)("has a complete no-offer flow for %s", async segment => {
  for (const sequence of [1,2,3,4] as const) {
    const content = await renderRecoveryContent({ ...base, segment }, sequence, "token")
    expect(content.text).toContain("https://musenz.com/nz/cart/recover/")
    expect(content.text).not.toMatch(/mystery discount|% off|code still works|midnight|full price/i)
  }
})
it("tests only framing of exactly the same existing offer", async () => {
  const mystery = await renderRecoveryContent({ ...base, recovery_offer: offer }, 3, "token")
  const explicit = await renderRecoveryContent({ ...base, recovery_offer: offer, recovery_assignment: { ...base.recovery_assignment!, offer_framing: "explicit" } }, 3, "token")
  expect(mystery.text).toContain("We dropped a mystery discount")
  expect(explicit.text).toContain("$20.00 off")
  expect(explicit.text).toContain("$150.00")
  expect(mystery.text).not.toContain("Bigger than")
  expect(offer.amount).toBe(20)
})
it("uses source subjects and actual cart reference", () => {
  expect(recoverySubject(2, base.cart_id)).toBe("Re: cart #23456789")
  expect(recoverySubject(3, base.cart_id)).toBe("Order status: incomplete")
})
it("resumes at first incomplete saved step, never assumes payment from a stale address", () => {
  expect(nextCheckoutStep({})).toBe("contact")
  expect(nextCheckoutStep({ email: "a@b.nz" })).toBe("shipping")
  const cart = { email: "a@b.nz", shipping_address: { first_name: "A", last_name: "B", address_1: "1 Test", city: "Auckland", postal_code: "1010", country_code: "nz" } }
  expect(nextCheckoutStep(cart)).toBe("delivery")
  expect(nextCheckoutStep({ ...cart, shipping_methods: [{}] })).toBe("payment")
})

it("escapes customer and product text in Melissa’s HTML note", async () => {
  const content = await renderRecoveryContent({ ...base, customer_name: '<script>alert(1)</script>', items: [{ ...base.items[0], title: '<img src=x onerror=alert(1)>' }] }, 2, "token")
  expect(content.html).not.toContain('<script>')
  expect(content.html).not.toContain('<img src=x')
  expect(content.html).toContain('&lt;img')
})
