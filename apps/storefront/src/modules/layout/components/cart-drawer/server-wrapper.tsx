"use client"

import { useEffect, useState } from "react"

import { useStorefrontSession } from "@lib/context/storefront-session-context"
import CartDrawer from "./index"

export default function CartDrawerWrapper() {
  const [mounted, setMounted] = useState(false)
  useEffect(() => setMounted(true), [])
  const hydratedSession = useStorefrontSession()
  // A deferred boundary may hydrate after the session request completes.
  // Its first browser render must still match the anonymous server markup.
  const session = mounted ? hydratedSession : null
  return (
    <CartDrawer
      cart={session?.cart ?? null}
      addonProducts={session?.addonProducts ?? []}
      countryCode={session?.countryCode ?? "nz"}
    />
  )
}
