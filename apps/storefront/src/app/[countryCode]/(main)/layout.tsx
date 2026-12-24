import { StorefrontSessionProvider } from "@lib/context/storefront-session-context"
import PersonalizedLayoutChrome from "@modules/layout/components/personalized-chrome"
import { Metadata } from "next"

import { CartDrawerProvider } from "@lib/context/cart-drawer-context"
import { SavedItemsProvider } from "@lib/context/saved-items-context"
import { getBaseURL } from "@lib/util/env"
import Footer from "@modules/layout/templates/footer"
import Nav from "@modules/layout/templates/nav"
import WelcomePopup from "@modules/marketing/components/welcome-popup"
import { MarketingOverlayProvider } from "@modules/marketing/context/marketing-overlay-context"

export const revalidate = 3600
export async function generateStaticParams() {
  return [{ countryCode: "nz" }]
}

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
}

export default function PageLayout(props: { children: React.ReactNode }) {
  return (
    <CartDrawerProvider>
      <MarketingOverlayProvider>
        <SavedItemsProvider>
          <StorefrontSessionProvider>
            <Nav />
            <PersonalizedLayoutChrome />
            <WelcomePopup />
            {props.children}
            <Footer />
          </StorefrontSessionProvider>
        </SavedItemsProvider>
      </MarketingOverlayProvider>
    </CartDrawerProvider>
  )
}
