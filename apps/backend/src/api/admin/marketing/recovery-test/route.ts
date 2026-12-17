import type { AuthenticatedMedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { testRecoveryFlowWorkflow } from "../../../../workflows/marketing/test-recovery-flow"
import { z } from "@medusajs/framework/zod"
export async function POST(req: AuthenticatedMedusaRequest, res: MedusaResponse) {
  const input = z.object({ confirmation: z.literal("SEND RECOVERY TESTS") }).parse(req.body)
  const { result } = await testRecoveryFlowWorkflow(req.scope).run({ input })
  res.json(result)
}
