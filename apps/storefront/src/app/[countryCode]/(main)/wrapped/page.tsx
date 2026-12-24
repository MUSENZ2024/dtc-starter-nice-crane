import { BIRKENSTOCK_DRAFTED } from "@lib/util/brand-visibility"
import type { Metadata } from "next"
import Image from "next/image"
import { listProducts } from "@lib/data/products"
import { getProductPrice } from "@lib/util/get-product-price"
import { isProductOutOfStock } from "@lib/util/product-availability"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { wrappedPairs } from "@modules/home/components/wrapped/data"
import styles from "@modules/home/components/wrapped/wrapped.module.css"

export const metadata: Metadata = {
  title: "Your 2026 sneaker wrapped is here",
  description: `Your 2026 rotation. Explore MUSE's Wrapped edit: ${wrappedPairs.map((pair) => pair.name).join(", ")}.`,
  alternates: { canonical: "/wrapped" },
  openGraph: {
    title: "Your 2026 sneaker wrapped is here | MUSE NZ",
    description: "The favourites. The pairs you kept on repeat. Explore MUSE's Wrapped edit.",
    url: "/wrapped",
    images: BIRKENSTOCK_DRAFTED ? [] : [{ url: "/campaigns/wrapped-2026/rotation.jpg", width: 1080, height: 1440, alt: "MUSE 2026 rotation, five featured pairs" }],
  },
}

export default async function WrappedPage({ params }: { params: Promise<{ countryCode: string }> }) {
  const { countryCode } = await params
  const result = await listProducts({ countryCode, queryParams: { handle: wrappedPairs.map(pair => pair.handle), limit: wrappedPairs.length }, revalidateSeconds: 3600 }).catch(() => null)
  const catalogue = new Map(result?.response.products.map(product => [product.handle, product]) ?? [])

  return (
    <main className={styles.page}>
      <section className={styles.pageHero}>
        <h1>Your 2026 sneaker wrapped is here</h1>
        <p>The favourites. The pairs you kept on repeat.</p>
        <nav className={styles.jumpLinks} aria-label="Jump to a featured pair">
          {wrappedPairs.map((pair, index) => <a key={pair.handle} href={`#pair-${index + 1}`}>{index + 1}. {pair.name.replace("Onitsuka Tiger ", "").replace("Birkenstock ", "").replace("Dr. Martens ", "")}</a>)}
        </nav>
      </section>

      <section className={styles.rotation} aria-labelledby="rotation-title">
        <div className={styles.sectionHeading}>
          <h2 id="rotation-title">Your 2026 rotation, top {wrappedPairs.length} pairs</h2>
        </div>
        <div className={styles.grid}>
          {wrappedPairs.map((pair, index) => {
            const product = catalogue.get(pair.handle)
            const { cheapestPrice } = product ? getProductPrice({ product }) : { cheapestPrice: null }
            const unavailable = !product || isProductOutOfStock(product)
            const href = product ? `/products/${product.handle}` : "/categories/footwear"
            return (
              <article className={styles.pair} id={`pair-${index + 1}`} key={pair.handle}>
                <LocalizedClientLink href={href} className={`${styles.photo} ${styles[pair.tone]}`} aria-label={product ? `View ${product.title}` : `Browse alternatives to ${pair.name}`}>
                  <span className={styles.rank} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                  <Image src={`/campaigns/wrapped-2026/${pair.image}`} alt={`${pair.name}, ${pair.colour}`} width={1000} height={600} loading="lazy" sizes="(max-width: 700px) calc(100vw - 40px), 490px" className={pair.image === "boston.webp" ? styles.boston : styles.shoe} />
                </LocalizedClientLink>
                <div className={styles.details}>
                  <h3><LocalizedClientLink href={href}>{pair.name}</LocalizedClientLink></h3>
                  <p className={styles.colour}>{pair.colour}</p>
                  <p className={styles.note}>{pair.note}</p>
                  {cheapestPrice && <p className={styles.price}>{cheapestPrice.calculated_price}</p>}
                  {unavailable && <p className={styles.unavailable}>{product ? "Currently sold out. View the pair for details." : "This pair is currently unavailable in the edit. Explore the footwear range."}</p>}
                  <LocalizedClientLink href={href} className={styles.productLink}>{product ? "View the pair" : "Explore footwear"}</LocalizedClientLink>
                </div>
              </article>
            )
          })}
        </div>
      </section>
      <section className={styles.end}>
        <h2>That’s a wrap on 2026.<br />Your wishlist, however, is ongoing.</h2>
        <LocalizedClientLink href="/categories/footwear" className={styles.button}>Find your next pair <span aria-hidden="true">↗</span></LocalizedClientLink>
      </section>
    </main>
  )
}
