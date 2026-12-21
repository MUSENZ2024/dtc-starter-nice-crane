import { getBaseURL } from "@lib/util/env"
import { Metadata } from "next"
import localFont from "next/font/local"
import Script from "next/script"
import MetaPixel from "@modules/analytics/components/meta-pixel"
import { META_PIXEL_ID } from "@lib/meta-pixel"
import "styles/globals.css"
import "styles/retail-theme.css"

const GOOGLE_TAG_ID = "GT-M638GBXN"

export const metadata: Metadata = {
  metadataBase: new URL(getBaseURL()),
  applicationName: "MUSE NZ",
  title: {
    default: "MUSE NZ | Affordable Sneakers, Shoes & Streetwear",
    template: "%s | MUSE NZ",
  },
  description:
    "Shop affordable sneakers, shoes, retro runners, puffers and streetwear at MUSE NZ. Discover discounted styles, NZ Stock and tracked New Zealand delivery.",
  keywords: [
    "affordable sneakers NZ",
    "discounted shoes NZ",
    "cheap shoes NZ",
    "sneakers NZ",
    "retro runners NZ",
    "puffer jackets NZ",
    "streetwear NZ",
    "NZ Stock shoes",
  ],
  authors: [{ name: "MUSE NZ", url: getBaseURL() }],
  creator: "MUSE NZ",
  publisher: "MUSE NZ",
  category: "shopping",
  icons: {
    icon: [
      { url: "/icon.png", type: "image/png", sizes: "512x512" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: [{ url: "/apple-icon.png", sizes: "180x180" }],
  },
  openGraph: {
    type: "website",
    locale: "en_NZ",
    url: "/",
    siteName: "MUSE NZ",
    title: "MUSE NZ | Affordable Sneakers, Shoes & Streetwear",
    description:
      "Shop affordable sneakers, shoes, retro runners, puffers and streetwear with NZ Stock options and tracked New Zealand delivery.",
  },
  twitter: {
    card: "summary_large_image",
    title: "MUSE NZ | Affordable Sneakers, Shoes & Streetwear",
    description:
      "Affordable sneakers, discounted shoes, puffers and streetwear for New Zealand.",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
}

const roboto = localFont({
  src: [
    { path: "../../public/email-fonts/roboto-latin.woff2", weight: "300", style: "normal" },
    { path: "../../public/email-fonts/roboto-latin.woff2", weight: "400", style: "normal" },
    { path: "../../public/email-fonts/roboto-latin.woff2", weight: "500", style: "normal" },
    { path: "../../public/email-fonts/roboto-latin.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-roboto",
})

const robotoCondensed = localFont({
  src: [
    { path: "../../public/email-fonts/roboto-condensed-latin.woff2", weight: "400", style: "normal" },
    { path: "../../public/email-fonts/roboto-condensed-latin.woff2", weight: "700", style: "normal" },
  ],
  display: "swap",
  variable: "--font-roboto-condensed",
})

export default function RootLayout(props: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      data-mode="light"
      className={`${roboto.variable} ${robotoCondensed.variable}`}
    >
      <body className="muse-retail-theme bg-muse-cream font-sans text-muse-black antialiased">
        <aside
          aria-label="Christmas delivery cutoff"
          className="flex flex-col items-center justify-center gap-1 bg-[#C1440E] px-4 py-3 text-center text-[12px] leading-relaxed text-white sm:text-[13px]"
        >
          <strong className="font-bold">
            Christmas delivery cutoff has passed (16 Nov)
          </strong>
          <p className="max-w-3xl">
            You can still shop as usual. We’ll continue processing orders, but we
            can no longer guarantee delivery before Christmas.
          </p>
        </aside>
        <main className="relative">{props.children}</main>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GOOGLE_TAG_ID}`}
          strategy="lazyOnload"
        />
        <Script id="google-tag" strategy="afterInteractive">
          {`
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('js', new Date());
            gtag('config', '${GOOGLE_TAG_ID}');
          `}
        </Script>
        <MetaPixel />
        <noscript>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            height="1"
            width="1"
            style={{ display: "none" }}
            src={`https://www.facebook.com/tr?id=${META_PIXEL_ID}&ev=PageView&noscript=1`}
            alt=""
          />
        </noscript>
      </body>
    </html>
  )
}
