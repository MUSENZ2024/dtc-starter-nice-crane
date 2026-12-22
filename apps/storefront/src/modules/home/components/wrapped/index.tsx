import Image from "next/image"
import LocalizedClientLink from "@modules/common/components/localized-client-link"
import { wrappedPairs } from "./data"
import styles from "./wrapped.module.css"

export default function WrappedHero() {
  return (
    <section className={styles.hero} aria-labelledby="wrapped-home-title">
      <div className={styles.copy}>
        <h1 id="wrapped-home-title">Your 2026 sneaker <span>wrapped</span> is here</h1>
        <p>The favourites. The pairs you kept on repeat.</p>
        <LocalizedClientLink href="/wrapped" className={styles.button}>Explore your Wrapped <span aria-hidden="true">↗</span></LocalizedClientLink>
      </div>
      <LocalizedClientLink href="/wrapped" className={`${styles.heroArt} ${wrappedPairs.length === 4 ? styles.fourPairs : ""}`} aria-label={`Discover the ${wrappedPairs.length} pairs in MUSE Wrapped 2026`}>
        {wrappedPairs.map((pair, index) => (
          <div className={`${styles.heroTile} ${styles[pair.tone]}`} key={pair.handle}>
            <span className={styles.miniRank} aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
            <Image src={`/campaigns/wrapped-2026/${pair.image}`} alt={pair.name} width={1000} height={600} priority={index === 0} sizes="(max-width: 700px) 45vw, 25vw" className={pair.image === "boston.webp" ? styles.boston : styles.shoe} />
          </div>
        ))}
      </LocalizedClientLink>
    </section>
  )
}
