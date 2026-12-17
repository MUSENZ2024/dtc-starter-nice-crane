"use client"

import manifest from "./generated.json"
import { imageKey } from "./image-key.cjs"

// This only selects an existing file: it never calls a transformation service.
export default function staticImageLoader({ src, width }) {
  const key = imageKey(src)
  const entry = manifest[key]
  // New catalogue photos remain visible immediately, before the next build.
  if (!entry) return src
  const selected =
    entry.widths.find((value) => value >= width) ?? entry.widths.at(-1)
  return `/images/prebuilt/${key}-${entry.version}-${selected}.webp`
}
