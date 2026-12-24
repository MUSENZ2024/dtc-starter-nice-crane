const checkEnvVariables = require("./check-env-variables")

checkEnvVariables()

// Development can serve originals before the first image preparation. The
// production build always generates the complete manifest before next build.
const fs = require("node:fs")
const path = require("node:path")
const imageManifest = path.join(__dirname, "src/lib/images/generated.json")
if (!fs.existsSync(imageManifest)) fs.writeFileSync(imageManifest, "{}")

/**
 * @type {import('next').NextConfig}
 */
const nextConfig = {
  reactStrictMode: true,
  // Bound standard Next.js cache expiry. Medusa Cloud's adapter can rewrite
  // the hosted CDN headers; verify those separately after deployment.
  expireTime: 3600,
  logging: {
    fetches: {
      fullUrl: true,
    },
  },
  images: {
    loader: "custom",
    loaderFile: "./src/lib/images/static-loader.js",
    formats: ["image/avif", "image/webp"],
    minimumCacheTTL: 2678400,
    qualities: [45, 50, 60, 65, 75],
    deviceSizes: [480, 960, 1440],
    imageSizes: [160],
    // No source is permitted through the legacy runtime optimizer. The custom
    // loader serves prepared assets or originals directly, without that route.
    remotePatterns: [],
    localPatterns: [],
  },
  async rewrites() {
    return [
      { source: "/marketing", destination: "/marketing.html" },
      {
        source: "/analytics",
        destination: "/analytics.html",
      },
    ]
  },
  // Next.js cache preferences; Medusa Cloud may override these headers.
  // Hashed campaign/brand assets use /_next/static/media instead of the
  // runtime image optimiser. Verify hosted headers before claiming caching.
  async headers() {
    return [
      {
        // Email clients fetch these public fonts from a different origin.
        source: "/email-fonts/:path*",
        headers: [{ key: "Access-Control-Allow-Origin", value: "*" }],
      },
      {
        source: "/:all*(svg|jpg|jpeg|png|webp|avif|gif|ico|woff|woff2|mp4)",
        headers: [
          {
            key: "Cache-Control",
            value: "public, max-age=2678400, immutable",
          },
        ],
      },
    ]
  },
}

module.exports = nextConfig
