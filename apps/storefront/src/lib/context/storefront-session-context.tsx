"use client"

import { createContext, startTransition, useContext, useEffect, useState } from "react"
import { usePathname } from "next/navigation"
import { getStorefrontSession } from "@lib/data/storefront-session"
import { useCartDrawer } from "./cart-drawer-context"

type Session = Awaited<ReturnType<typeof getStorefrontSession>>
const SessionContext = createContext<Session | null>(null)

// Personal data is requested via an uncached Server Action after hydration;
// it is never serialized into the shared HTML/RSC page cache.
export function StorefrontSessionProvider({
  children,
}: {
  children: React.ReactNode
}) {
  const [session, setSession] = useState<Session | null>(null)
  const pathname = usePathname()
  const { isOpen, isCartMutating } = useCartDrawer()
  useEffect(() => {
    let active = true
    let request = 0
    const refresh = async () => {
      const current = ++request
      try {
        const next = await getStorefrontSession()
        if (active && current === request) startTransition(() => setSession(next))
      } catch (error) {
        console.error("[storefront:session-refresh-failed]", error)
      }
    }
    if (!isCartMutating) void refresh()
    const onChange = () => {
      void refresh()
    }
    const onFocus = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    window.addEventListener("muse:cart-updated", onChange)
    window.addEventListener("focus", onFocus)
    return () => {
      active = false
      window.removeEventListener("muse:cart-updated", onChange)
      window.removeEventListener("focus", onFocus)
    }
  }, [pathname, isOpen, isCartMutating])
  return (
    <SessionContext.Provider value={session}>
      {children}
    </SessionContext.Provider>
  )
}

export const useStorefrontSession = () => useContext(SessionContext)
