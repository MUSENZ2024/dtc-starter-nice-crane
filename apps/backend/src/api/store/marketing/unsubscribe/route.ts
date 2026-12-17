import { unsubscribeRecoveryWorkflow } from "../../../../workflows/marketing/unsubscribe-recovery"
import { MedusaError } from "@medusajs/framework/utils"
import { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { verifyMarketingToken } from "../../../../lib/marketing-consent"
import { unsubscribeMarketingProfileWorkflow } from "../../../../workflows/marketing/unsubscribe-marketing-profile"
import type { PostStoreMarketingUnsubscribe } from "../validators"

export async function POST(
  req: MedusaRequest<PostStoreMarketingUnsubscribe>,
  res: MedusaResponse,
) {
  const subscriberId = verifyMarketingToken(req.validatedBody.token)
  if (!subscriberId) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, "Invalid unsubscribe link")
  }
  if (subscriberId.startsWith("recovery:")) {
    await unsubscribeRecoveryWorkflow(req.scope).run({ input: { tracking_token: subscriberId.slice("recovery:".length) } })
    return res.status(200).json({ success: true, status: "unsubscribed" })
  }
  await unsubscribeMarketingProfileWorkflow(req.scope).run({
    input: { subscriber_id: subscriberId, message_token: req.validatedBody.message_token, source: "campaign_landing_page" },
  })
  res.status(200).json({ success: true, status: "unsubscribed" })
}
