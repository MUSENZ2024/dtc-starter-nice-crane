import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { z } from "@medusajs/framework/zod"
import { previewBuckyDropExchange } from "../../../../../../../../lib/buckydrop-exchange"
import { submitBuckyDropExchangeWorkflow } from "../../../../../../../../workflows/submit-buckydrop-exchange"

export const SubmitExchangeSchema = z.object({
  dryRun: z.boolean().optional(),
  fingerprint: z.string().regex(/^[a-f0-9]{64}$/).optional(),
}).refine(body => body.dryRun || body.fingerprint, { message: "Preview the exchange before submitting" })
export type SubmitExchangeBody = z.infer<typeof SubmitExchangeSchema>

export async function POST(req: AuthenticatedMedusaRequest<SubmitExchangeBody>, res: MedusaResponse) {
  if (req.validatedBody.dryRun) {
    const { payload, fingerprint } = await previewBuckyDropExchange(req.scope, req.params.id, req.params.exchange_id)
    return res.json({ payload, fingerprint })
  }
  const { result } = await submitBuckyDropExchangeWorkflow(req.scope).run({ input: {
    order_id: req.params.id, exchange_id: req.params.exchange_id, fingerprint: req.validatedBody.fingerprint!,
  } })
  return res.status(result.success ? 200 : 502).json(result)
}
