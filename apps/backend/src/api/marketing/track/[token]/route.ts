import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { marketingDestination, validMarketingSignature } from "../../../../lib/marketing-tracking"
import { recordMarketingEngagementWorkflow } from "../../../../workflows/marketing/record-marketing-engagement"

// Public token-authenticated endpoint for email clients; no subscriber data is returned.
export async function GET(req: MedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store, max-age=0")
  res.setHeader("Referrer-Policy", "no-referrer")
  res.setHeader("X-Robots-Tag", "noindex, nofollow")
  const token = req.params.token
  const kind = req.query.kind
  if (!/^[\w-]{24,128}$/.test(token) || (kind !== "click" && kind !== "open")) return res.status(400).end()
  const destination = typeof req.query.url === "string" ? req.query.url : ""
  if (kind === "click" && (!marketingDestination(destination) || !validMarketingSignature(token, destination, String(req.query.sig || "")))) return res.status(400).end()
  try {
    await recordMarketingEngagementWorkflow(req.scope).run({ input: { token, kind, destination: kind === "click" ? destination : undefined, device: /GoogleImageProxy|GoogleImage|YahooMailProxy|Outlook.*Proxy/i.test(String(req.headers["user-agent"] || "")) ? "proxy" : /Mobile|Android|iPhone/i.test(String(req.headers["user-agent"] || "")) ? "mobile" : /Windows|Macintosh|Linux/i.test(String(req.headers["user-agent"] || "")) ? "desktop" : "unknown" } })
  } catch {
    // A reporting outage must not prevent a recipient reaching the store.
    req.scope.resolve("logger").warn("Marketing engagement could not be recorded")
  }
  if (kind === "click") return res.redirect(302, destination)
  res.setHeader("Content-Type", "image/gif")
  return res.status(200).send(Buffer.from("R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7", "base64"))
}
