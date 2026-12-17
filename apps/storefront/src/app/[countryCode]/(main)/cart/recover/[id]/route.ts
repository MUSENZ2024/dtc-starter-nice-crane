import { sdk } from "@lib/config"
import { NextRequest, NextResponse } from "next/server"

export async function GET(request: NextRequest, { params }: { params: Promise<{ countryCode: string; id: string }> }) {
  const { countryCode, id } = await params
  const tracking_token = request.nextUrl.searchParams.get("ac")
  const fallback = () => {
    const response = NextResponse.redirect(new URL(`/${countryCode}/cart?recovery=unavailable`, request.url))
    response.headers.set("Cache-Control", "private, no-store")
    response.headers.set("Referrer-Policy", "no-referrer")
    return response
  }
  if (!tracking_token || !/^[a-z]{2}$/i.test(countryCode)) return fallback()
  try {
    const result = await sdk.client.fetch<{ cart_id: string; next_step: string; offer_applied: boolean }>("/store/abandoned-carts/resume", { method: "POST", body: { cart_id: id, tracking_token }, cache: "no-store" })
    if (result.cart_id !== id || !["contact", "shipping", "delivery", "payment", "cart"].includes(result.next_step)) return fallback()
    const destination = new URL(`/${countryCode}/${result.next_step === "cart" ? "cart" : "checkout"}`, request.url)
    if (result.next_step === "cart") destination.searchParams.set("recovery", "review")
    else destination.searchParams.set("muse_step", result.next_step)
    if (result.next_step === "payment") destination.searchParams.set("step", "payment")
    const response = NextResponse.redirect(destination)
    response.cookies.set("_medusa_cart_id", id, { maxAge: 60 * 60 * 24 * 7, httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production" })
    response.headers.set("Cache-Control", "private, no-store")
    response.headers.set("Referrer-Policy", "no-referrer")
    return response
  } catch { return fallback() }
}
