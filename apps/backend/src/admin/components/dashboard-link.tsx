import { useEffect, useRef, useState } from "react"
import { Button, Container, Text } from "@medusajs/ui"
import { sdk } from "../lib/sdk"

export const DashboardLink = ({ dashboard }: { dashboard: "analytics" | "marketing" }) => {
  const started = useRef(false)
  const [error, setError] = useState(false)
  const open = async () => {
    setError(false)
    try {
      const { url } = await sdk.client.fetch<{ url: string }>(`/admin/dashboard-access?dashboard=${dashboard}`)
      const target = new URL(url)
      if (target.origin !== "https://musenz.com" || target.pathname !== `/${dashboard}`) throw new Error("Invalid dashboard destination")
      window.location.replace(target.href)
    } catch { setError(true) }
  }
  useEffect(() => { if (!started.current) { started.current = true; void open() } }, [])
  return <Container className="px-6 py-4"><Text>{error ? "The dashboard could not be opened. Check your Medusa login and try again." : "Opening your MUSE dashboard…"}</Text>{error && <Button size="small" className="mt-3" onClick={open}>Try again</Button>}</Container>
}
