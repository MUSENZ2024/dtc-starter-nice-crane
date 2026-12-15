import { christmasWelcomeContent } from "./christmas-welcome-content"
import type { WelcomeEmailProps } from "../emails/MarketingWelcomeTemplate"

// Every signup source uses this renderer. Never silently fall back to an older
// welcome design when a flow step is missing its Christmas template.
export async function renderMarketingWelcomeContent(props: WelcomeEmailProps) {
  const content = christmasWelcomeContent(props)
  if (!content) throw new Error(`Christmas welcome template is not configured: ${props.templateKey}`)
  return content
}

export async function renderMarketingWelcomeEmail(props: WelcomeEmailProps) {
  const content = await renderMarketingWelcomeContent(props)
  return content.html || content.text
}
