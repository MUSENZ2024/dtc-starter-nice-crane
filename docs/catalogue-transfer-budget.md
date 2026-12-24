# Catalogue transfer budget

Public catalogue and recommendation data is cached for one hour. Product pages,
home merchandising, cart recommendation cards and public HTML reuse this data.
Customer/cart/checkout requests retain their existing private behavior and Medusa
validates current price and stock on cart writes. Displayed catalogue changes may
take an hour plus stale revalidation to appear.

Recommendation ranking, the 32-candidate pool, four cards, delivery labels,
size picker and add-to-cart behavior remain intact. Candidate hydration is keyed
by individual product and market, so unrelated product pages share fetched data.
Cold-cache concurrency is limited to eight candidate reads at once.

Finite ID/handle filters cap their request limit to the number of identifiers.
A single-handle detail lookup therefore makes one request rather than six.

The storefront opts into smaller Store API product responses with the
`x-muse-product-view` header (`card` or `detail`). A middleware projects only
redundant nested variant option and calculated-price fields after the ordinary
Medusa handler has applied sales-channel scope, pricing and inventory. Product
metadata, variant metadata, image mappings, prices, stock quantities and size
option identifiers remain. Ordinary Store API clients and error responses are
unchanged. The response varies on the opt-in header.

## Validation

- `node --test scripts/test-catalogue-transfer.cjs scripts/test-public-catalogue-cache.cjs scripts/test-product-search.cjs`
- Backend and storefront type checks and production builds.
- Two product pages must retain the same four recommendations and size pickers.
- Inspect fetch-cache entries: individual recommendation product IDs, 3600-second revalidation.
- Check live private pages are not shared-cache hits with `scripts/verify-storefront-cache.cjs`.
- Compare product API response bytes and daily billed GB over at least 24 hours.

## Limit

40 GB per 31-day billing cycle allows about 1.29 GB/day across all billable
transfer. These optimizations reduce traffic; they do not enforce a hard quota.
The current cycle is already over allowance. Do not claim they undo incurred
usage or guarantee no future overage under arbitrary traffic. Medusa documents
a Flex budget **alert**, not a hard transfer cutoff that preserves store access.
