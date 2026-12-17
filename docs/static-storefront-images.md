# Storefront images without runtime transformation charges

The storefront uses a custom Next.js loader which selects existing WebP files
under `/images/prebuilt/`. It does not request `/_next/image` or
`/medusa-cdn/images/`. Existing `<Image>` layout, lazy loading, priorities and
responsive `sizes` remain in place.

Before `next build`, `apps/storefront/scripts/prepare-static-images.cjs` reads the
published catalogue with the Store SDK (no Admin access or product writes),
collects public images and embedded remote photos, and prepares 160, 480, 960
and 1440 pixel widths at WebP quality 75. It preserves aspect ratio, orientation
and alpha, never enlarges small sources, and leaves animated images alone.
Source-content hashes version the filenames so replacements do not reuse stale
immutable URLs. The generator checks source-key collisions.

Build output contains the images; Git contains only the generator and loader.
Original downloads and encoded variants can be reused from `.next/cache` when
the build cache persists. Remote originals are revalidated with ETag or
Last-Modified. A small number of unavailable old sources retain their original
URLs; a broad failure aborts the build. The failure report is in
`.next/cache/prebuilt-images-v1/failures.json`.

New images added after a build display immediately at their original URL, with
no paid optimizer fallback. Rebuild to prepare responsive versions for them.
Existing generated public assets are not pruned during a build, so build-cache
or local development leftovers can be cleaned by removing public/images/prebuilt
before the next preparation. Never remove deployed assets in-place.

## Validation

- `pnpm --filter @dtc/storefront images:prepare`
- `node --test scripts/test-static-images.cjs`
- `pnpm --filter @dtc/storefront build`
- Check home, store, a product gallery, cart and mobile rendering. Image
  requests should use static files or original URLs, with no runtime optimizer
  URLs. Check deployed static asset cache headers too.

## Cloud setting and billing

Disable **Image transformation** in each relevant Cloud storefront environment;
the setting takes effect on deployment. That switch controls the Medusa URL
route and does not disable Next.js image optimization on its own. The custom
loader is necessary for Next.js components.

On 17 December 2026, Production's switch was turned off in the dashboard.
The usage page showed 233/500 included build minutes, image charges $0 and
221,000 one-off transformation credits expiring 15 January 2027. It also showed
$59.46 in existing unrelated usage charges. These are observations for that
date, not ongoing guarantees.

This approach removes the storefront's runtime transformation requests; normal
hosting, build, storage and traffic allowances still apply. Do not describe it
as a guarantee of a zero total Cloud bill. Medusa should confirm how legacy
image URLs, bots and an account-level spending cap are handled.
