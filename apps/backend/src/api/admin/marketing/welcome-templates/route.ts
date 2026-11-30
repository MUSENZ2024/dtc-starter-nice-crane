import { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { CHRISTMAS_WELCOME_COPY, christmasWelcomeContent } from "../../../../lib/christmas-welcome-content"
export async function GET(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  res.setHeader("Cache-Control", "no-store")
  const key = typeof req.query.key === "string" ? req.query.key : ""
  if (!key) return res.json({ templates: Object.entries(CHRISTMAS_WELCOME_COPY).map(([key, item]) => ({ key, subject: item.subject, preview_text: item.preview_text, format: item.html ? "html" : "text" })) })
  if (!(key in CHRISTMAS_WELCOME_COPY)) return res.status(404).json({ message: "Unknown welcome template" })
  const storefront = process.env.STOREFRONT_URL || "https://musenz.com"
  const content = christmasWelcomeContent({ templateKey: key, previewText: "", firstName: "there", code: "MUSE-PREVIEW", expiresAt: "your recipient’s actual expiry", preference: "everything", shopUrl: `${storefront}/store`, unsubscribeUrl: `${storefront}/marketing/unsubscribe?preview=1` })!
  res.setHeader("Content-Type", content.html ? "text/html; charset=utf-8" : "text/plain; charset=utf-8")
  return res.send(content.html || content.text)
}
