// Customer state must never enter the full-page or CDN cache.
export const dynamic = "force-dynamic"

export default function PrivateLayout({ children }: { children: React.ReactNode }) {
  return children
}
