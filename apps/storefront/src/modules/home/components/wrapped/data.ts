import { isDraftedBrandContent } from "@lib/util/brand-visibility"

const allWrappedPairs = [
  { handle: "asics-onitsuka-tiger-mexico-66-kill-bill", name: "Onitsuka Tiger Mexico 66", colour: 'Yellow / Black (“Kill Bill”)', image: "mexico.webp", note: "The pair that made yellow feel like a neutral.", tone: "lime" },
  { handle: "birkenstock-boston-soft-footbed-suede-taupe", name: "Birkenstock Boston", colour: "Taupe", image: "boston.webp", note: "Your most loyal relationship? The pair by the front door.", tone: "lavender" },
  { handle: "salomon-xt-6-white-footwear-silver", name: "Salomon XT-6", colour: "White / Footwear Silver", image: "salomon.webp", note: "The scenic route to your morning coffee.", tone: "cyan" },
  { handle: "puma-speedcat-og-black-white", name: "PUMA Speedcat OG", colour: "Black / White", image: "speedcat.webp", note: "Low profile. High rotation.", tone: "coral" },
  { handle: "dr-martens-adrian-smooth-leather-tassel-loafers-black", name: "Dr. Martens Adrian", colour: "Black tassel loafer", image: "adrian.webp", note: "The dressed-up chapter of your shoe obsession.", tone: "lime" },
] as const

export const wrappedPairs = allWrappedPairs.filter((pair) => !isDraftedBrandContent(pair.handle, pair.name))
