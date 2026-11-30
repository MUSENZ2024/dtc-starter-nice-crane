import type { MedusaContainer } from "@medusajs/framework/types"
import { sendTrackedEmailWorkflow } from "../workflows/marketing/send-tracked-email"
import type { TrackedEmailInput } from "../workflows/steps/marketing/send-tracked-email"
export async function sendTrackedEmail(container: MedusaContainer, input: TrackedEmailInput) {
  const { result } = await sendTrackedEmailWorkflow(container).run({ input })
  return result
}
