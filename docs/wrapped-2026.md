# MUSE Wrapped 2026

Scope: replace only the homepage campaign hero; add /wrapped with the five-pair supplied editorial edit. Existing navigation, footer, catalog, checkout, promotions and other homepage sections remain outside this change.

Title: Your 2026 sneaker wrapped is here.
Homepage CTA and hero artwork link: /wrapped.

Pairs, in supplied order: Onitsuka Tiger Mexico 66 Yellow/Black; Birkenstock Boston Taupe; Salomon XT-6 White/Footwear Silver; PUMA Speedcat OG Black/White; Dr. Martens Adrian black tassel loafer. The catalogue identifies the last pair as Adrian, not Bex; do not assert an unverified Bex variant. Editorial ranking is MUSE's edit, not an independently established global sales ranking.

Design: campaign-scoped CSS module; near-black #131216, paper #fbf6f0, lime #c1f078, coral #ff9993, lavender #ab98ff, cyan #b3edf0. Existing Roboto and Roboto Condensed remain. Responsive hero and ranked product layout; visible keyboard focus and native links; no required animation. Product photography must not blend into campaign colours. Decorative gradient strip retained from the supplied Wrapped direction despite mechanical detector accent-stripe warning.

Data: existing listProducts server helper loads the five selected handles for the current market, using current regional prices and stock. Missing catalog entries route to alternatives without an invented price. Sold-out entries retain their product link with a clear status. Homepage graphic is static campaign art; prices exist only in the dynamic campaign page.

Assets: product sources copied from EmailDesign/campaigns/wrapped-2026/assets/{mexico,salomon,speedcat,adrian}.jpg (original GOAT images, not generated tight variants); Boston is the supplied boston-user.png. Converted to WebP without changing product features. Source-page/image provenance is in ../EmailDesign/campaigns/wrapped-2026/image-sources.json relative to the parent MUSE workspace. The supplied 09-2026-rotation.jpg is used for social metadata.

Validation: storefront tsc --noEmit --incremental false passed; targeted ESLint passed; / and /wrapped returned 200 at desktop 1440 and mobile 390 with no horizontal overflow or broken images. Five live prices rendered; homepage CTA /wrapped confirmed. Captures: parent MUSE workspace output/wrapped-site. Changes are local, not published.

Layout correction after user screenshot: removed oversized first-product exception. All five use consistent image/details rows on desktop and stacked mobile layout; narrower shared container, reduced hero title and section gaps, consistent separators and anchor offset. Copy removals preserved; prices have no From prefix. Browser checks: desktop 1440 and mobile 390 without overflow/broken images.
