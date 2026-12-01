"use client"

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from "@headlessui/react"
import styles from "./welcome-popup.module.css"
import { XMark } from "@medusajs/icons"
import { useParams, usePathname } from "next/navigation"
import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import { useCartDrawer } from "@lib/context/cart-drawer-context"
import { useMarketingOverlay } from "../../context/marketing-overlay-context"
import { recordMarketingCaptureEvent as trackCaptureEvent, subscribeToMarketing } from "../../lib/client"
import type { MarketingPreference } from "../../types"

const DISMISS_KEY = "muse_marketing_dismissed_until"
const SIGNED_UP_KEY = "muse_marketing_subscribed"
const SESSION_VIEW_KEY = "muse_marketing_popup_viewed"
const PRODUCT_VIEW_KEY = "muse_marketing_product_views"
const THIRTY_DAYS = 30 * 24 * 60 * 60 * 1000

const pageType = (pathname: string) =>
  pathname.includes("/products/") ? "product" : pathname.endsWith("/store") ? "store" : "other"

export default function WelcomePopup() {
  const pathname = usePathname()
  const params = useParams<{ countryCode?: string }>()
  const { isOpen: isCartOpen } = useCartDrawer()
  const { isMarketingActive, marketingSource, openMarketingDialog, closeMarketingDialog } = useMarketingOverlay()
  const [step, setStep] = useState<"signup" | "success">("signup")
  const [isPreview, setIsPreview] = useState(false)
  const [alreadySubscribed, setAlreadySubscribed] = useState(false)
  const preference: MarketingPreference = "everything"
  const [firstName, setFirstName] = useState("")
  const [email, setEmail] = useState("")
  const [submitState, setSubmitState] = useState<"idle" | "loading" | "error">("idle")
  const triggerArmed = useRef(false)
  const eligibleRecorded = useRef(false)

  const recordMarketingCaptureEvent = useCallback((event: Parameters<typeof trackCaptureEvent>[0]) => {
    if (!isPreview) void trackCaptureEvent({ ...event, variant: "christmas_2026" })
  }, [isPreview])

  useEffect(() => {
    const local = ["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)
    if (local && new URLSearchParams(window.location.search).get("previewPopup") === "christmas") {
      setIsPreview(true)
      openMarketingDialog("welcome_popup")
    }
  }, [openMarketingDialog])

  const excluded = useMemo(
    () => /\/(cart|checkout|order-confirmed|account|unsubscribe|preferences)(\/|$)/.test(pathname),
    [pathname],
  )

  useEffect(() => {
    if (!pathname.includes("/products/")) return
    const views = Number(sessionStorage.getItem(PRODUCT_VIEW_KEY) || "0") + 1
    sessionStorage.setItem(PRODUCT_VIEW_KEY, String(views))
    if (views >= 2) triggerArmed.current = true
  }, [pathname])

  useEffect(() => {
    if ((["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname) && new URLSearchParams(window.location.search).get("previewPopup") === "christmas") || isPreview || excluded || isCartOpen || localStorage.getItem(SIGNED_UP_KEY) === "true") return
    const dismissedUntil = Number(localStorage.getItem(DISMISS_KEY) || "0")
    if (dismissedUntil > Date.now() || sessionStorage.getItem(SESSION_VIEW_KEY) === "true") return

    const mobile = window.matchMedia("(max-width: 767px)").matches
    const delay = mobile ? 25000 : 13000
    const scrollThreshold = mobile ? 0.5 : 0.375
    if (!eligibleRecorded.current) {
      eligibleRecorded.current = true
      recordMarketingCaptureEvent({ event_type: "eligible", source: "welcome_popup", page_type: pageType(pathname), device_type: mobile ? "mobile" : "desktop" })
    }

    const openIfEligible = () => {
      if (isCartOpen || excluded || isMarketingActive || sessionStorage.getItem(SESSION_VIEW_KEY) === "true") return
      sessionStorage.setItem(SESSION_VIEW_KEY, "true")
      openMarketingDialog("welcome_popup")
      recordMarketingCaptureEvent({
        event_type: "popup_viewed",
        source: "welcome_popup",
        page_type: pageType(pathname),
        device_type: mobile ? "mobile" : "desktop",
      })
    }
    const timer = window.setTimeout(openIfEligible, delay)
    const onScroll = () => {
      const scrollable = document.documentElement.scrollHeight - window.innerHeight
      if ((scrollable > 0 && window.scrollY / scrollable >= scrollThreshold) || triggerArmed.current) {
        window.clearTimeout(timer)
        window.removeEventListener("scroll", onScroll)
        openIfEligible()
      }
    }
    window.addEventListener("scroll", onScroll, { passive: true })
    if (triggerArmed.current) openIfEligible()
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener("scroll", onScroll)
    }
  }, [excluded, isCartOpen, isMarketingActive, isPreview, openMarketingDialog, pathname, recordMarketingCaptureEvent])

  useEffect(() => {
    if (isCartOpen && isMarketingActive) closeMarketingDialog()
  }, [closeMarketingDialog, isCartOpen, isMarketingActive])

  const dismiss = () => {
    if (!isPreview) localStorage.setItem(DISMISS_KEY, String(Date.now() + THIRTY_DAYS))
    closeMarketingDialog()
    recordMarketingCaptureEvent({
      event_type: "dismissed",
      source: marketingSource,
      preference,
      page_type: pageType(pathname),
      device_type: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
    })
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (submitState === "loading") return
    if (isPreview) {
      setStep("success")
      return
    }
    setSubmitState("loading")
    recordMarketingCaptureEvent({
      event_type: "submitted",
      source: marketingSource,
      preference,
      page_type: pageType(pathname),
      device_type: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
    })
    try {
      const response = await subscribeToMarketing({
        email,
        firstName: firstName.trim(),
        preference,
        source: marketingSource,
        countryCode: params.countryCode || "nz",
      })
      localStorage.setItem(SIGNED_UP_KEY, "true")
      setAlreadySubscribed(response.status !== "subscribed")
      setStep("success")
      setSubmitState("idle")
      recordMarketingCaptureEvent({
        event_type: "succeeded",
        outcome: response.status,
        source: marketingSource,
        preference,
        page_type: pageType(pathname),
        device_type: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
      })
    } catch {
      setSubmitState("error")
      recordMarketingCaptureEvent({
        event_type: "error",
        source: marketingSource,
        preference,
        page_type: pageType(pathname),
        device_type: window.matchMedia("(max-width: 767px)").matches ? "mobile" : "desktop",
      })
    }
  }

  return (
    <Dialog open={isMarketingActive && !excluded && !isCartOpen} onClose={dismiss} className="relative z-[220]">
      <DialogBackdrop className={styles.backdrop} />
      <div className={styles.viewport}>
        <div className={styles.center}>
          <DialogPanel className={styles.panel}>
            <button type="button" onClick={dismiss} aria-label="Close signup dialog" className={styles.close}>
              <XMark className="h-4 w-4" />
            </button>
            <div className={styles.photograph}>
              {/* The supplied photograph stays intact; desktop displays its full portrait crop. */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/campaigns/christmas-2026/wrapped-sandals.webp" alt="Taupe sandals tied with a red Christmas ribbon" width={1200} height={1458} />
            </div>
            <div className={styles.content}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img className={styles.wordmark} src="/campaigns/christmas-2026/muse-logo-long.png" alt="MUSE" width={1669} height={351} />
              {step === "signup" ? (
                <form onSubmit={submit}>
                  <DialogTitle className={styles.title}>
                    <span>Unwrap</span>
                    <span><em>$20</em> off.</span>
                  </DialogTitle>
                  <p className={styles.tagline}>A little something for your next pair.</p>
                  <p className={styles.description}>Join the MUSE list for a one-time $20 welcome code when you spend $150 or more.</p>
                  <label htmlFor="welcome-marketing-first-name" className={styles.label}>First name</label>
                  <input id="welcome-marketing-first-name" name="given-name" type="text" autoComplete="given-name" required maxLength={80} pattern={".*\\S.*"} value={firstName} onChange={(event) => setFirstName(event.target.value)} placeholder="Your first name" className={styles.input} />
                  <label htmlFor="welcome-marketing-email" className={styles.label}>Email address</label>
                  <input id="welcome-marketing-email" type="email" inputMode="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" className={styles.input} aria-describedby="welcome-marketing-consent" />
                  <button type="submit" disabled={submitState === "loading"} className={styles.submit}>
                    {submitState === "loading" ? "Sending your code…" : "Send me my $20 code"}
                  </button>
                  {submitState === "error" && <p role="alert" className={styles.error}>We couldn’t add you just now. Check your connection and try again.</p>}
                  <p id="welcome-marketing-consent" className={styles.consent}>By joining, you agree to MUSE marketing emails. Unsubscribe anytime. <a href={`/${params.countryCode || "nz"}/privacy`}>Privacy Policy</a>.</p>
                </form>
              ) : (
                <div aria-live="polite" className={styles.success}>
                  <DialogTitle className={styles.successTitle}>{alreadySubscribed ? "You’re on the list." : "You’re in."}</DialogTitle>
                  <p className={styles.tagline}>{alreadySubscribed ? "Good to see you again." : "A little something is coming your way."}</p>
                  <p className={styles.description}>{alreadySubscribed ? "You’re already subscribed. Keep an eye on your inbox for MUSE drops, restocks and offers." : "Check your inbox for your one-time welcome code. New drops, restocks and offers will follow."}</p>
                  <button type="button" onClick={closeMarketingDialog} className={styles.submit}>Continue shopping</button>
                </div>
              )}
            </div>
          </DialogPanel>
        </div>
      </div>
    </Dialog>
  )
}
