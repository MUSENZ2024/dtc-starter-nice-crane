# Storefront CDN caching

Public catalogue HTML is shared between shoppers. Customer state is loaded separately through `getStorefrontSession`, a Server Action, after hydration. The homepage, product pages and static information/campaign pages can therefore use Next.js ISR and Medusa Cloud's Storefront CDN cache.

- `publicSdk` reads the English NZ catalogue without inspecting request cookies or sending a customer JWT. The existing `sdk` retains private authentication/locale behaviour for carts, accounts and checkout.
- The shared page revalidation interval is one hour. `expireTime: 3600` also bounds standard Next.js expiry. Medusa Cloud rewrites the hosted headers: observed responses use the remaining freshness (`s-maxage` between 0 and 3600 seconds) and a 30-day stale-while-revalidate fallback. The hosted acceptance check therefore validates the actual freshness and CDN hits rather than requiring the literal local header. Fetch and page caches are separate layers: catalogue changes are not guaranteed to appear immediately. Cart writes and checkout use Medusa's current prices and stock.
- `/products/[handle]` matches its public path directly. A locale rewrite hid unbuilt product paths from Next.js's prerender-manifest matching, causing them to render with private/no-store headers even after cookie reads were removed. New product paths are generated on demand; no build-time catalogue crawl is needed.
- Product variant image associations request image IDs rather than repeating each image record on every variant. Detail requests use batches of two to stay below Next.js's 2 MB fetch-cache entry limit.
- Cart/account/order layouts are explicitly dynamic. Filtered/search results remain request-driven; catalogue lookups still use the data cache. No private page response should be a CDN HIT.
- Variant and bag-edit query parameters are interpreted by client components. Public product HTML must not include session contents.
- The private session refreshes on navigation, bag opening, cart mutations and window focus. Quantity/removal/discount/cross-sell updates that don't use optimistic cart context also emit `muse:cart-updated`.

## Verification

```sh
pnpm --dir apps/storefront test
pnpm --dir apps/storefront build
node scripts/verify-storefront-cache.cjs http://localhost:8016
node scripts/verify-storefront-cache.cjs https://musenz.com --require-edge-hit
```

The read-only runtime check verifies cacheable responses, identical public HTML with different synthetic shopper cookies, and private responses for cart/account/checkout/order pages. It checks both a regular product and the Boston product experience. Runtime requests are necessary: build route labels alone do not prove that public rewritten URLs cache correctly.

Browser acceptance covers variant selection, add-to-bag, quantity changes, item removal and loading the bag after page navigation/reload. Do not enter checkout contact details or place an order during acceptance testing.

Medusa Cloud's CDN caching, Smart Placement and tag cache regional replication are already enabled in Production. They apply to the next storefront deployment. Next.js's existing image optimizer works independently of the separate Image transformation switch.

For immediate catalogue invalidation in a future integration, purge both the Next.js data/page cache and the CDN cache (`@medusajs/storefront`); `revalidateTag` alone does not purge the CDN. This release uses bounded time-based caching rather than introducing an admin webhook or secret.
