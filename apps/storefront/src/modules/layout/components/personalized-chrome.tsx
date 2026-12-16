"use client"

import { useEffect, useState } from "react"

import { useStorefrontSession } from "@lib/context/storefront-session-context"
import CartMismatchBanner from "@modules/layout/components/cart-mismatch-banner"
import FreeShippingPriceNudge from "@modules/shipping/components/free-shipping-price-nudge"

export default function PersonalizedLayoutChrome() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const hydratedSession = useStorefrontSession()
  // A deferred boundary may hydrate after the session request completes.
  // Its first browser render must still match the anonymous server markup.
  const session = mounted ? hydratedSession : null
  if (!session?.cart) return null
  return (
    <>
      {session.customer && (
        <CartMismatchBanner customer={session.customer} cart={session.cart} />
      )}
      <FreeShippingPriceNudge
        variant="popup"
        cart={session.cart}
        shippingOptions={session.shippingOptions}
      />
    </>
  )
}
