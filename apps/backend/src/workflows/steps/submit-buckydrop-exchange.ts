import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError } from "@medusajs/framework/utils"
import { BUCKYDROP_MODULE } from "../../modules/buckydrop"
import type BuckyDropModuleService from "../../modules/buckydrop/service"
import { previewBuckyDropExchange } from "../../lib/buckydrop-exchange"

export type SubmitBuckyDropExchangeInput = { order_id: string; exchange_id: string; fingerprint: string }

// Irreversible external purchase: retain the claim on every outcome, including a
// timeout or process crash. Never compensate it by deleting the deduplication row.
export const submitBuckyDropExchangeStep = createStep("submit-buckydrop-exchange", async (input: SubmitBuckyDropExchangeInput, { container }) => {
  const svc: BuckyDropModuleService = container.resolve(BUCKYDROP_MODULE)
  const preview = await previewBuckyDropExchange(container, input.order_id, input.exchange_id)
  if (preview.fingerprint !== input.fingerprint) {
    throw new MedusaError(MedusaError.Types.CONFLICT, "Replacement or delivery details changed. Preview the exchange again.")
  }
  const [existing] = await svc.listBuckyDropShopOrders({ exchange_id: input.exchange_id })
  if (existing) throw new MedusaError(MedusaError.Types.CONFLICT,
    `This exchange already has a BuckyDrop submission (${existing.status}). Check the supplier order before taking further action.`)
  svc.assertConfigured()
  // Unique exchange_id and partner_order_no make concurrent calls safe, even
  // across server instances. Insert must succeed BEFORE making the paid request.
  const record = await svc.createBuckyDropShopOrders({
    order_id: input.order_id, exchange_id: input.exchange_id,
    partner_order_no: String(preview.payload.partnerOrderNo), status: "submitting",
    submission_payload: { ...preview.payload, muse_item_bindings: preview.itemBindings },
  })
  try {
    const result = await svc.createShopOrder(preview.payload)
    const updated = await svc.updateBuckyDropShopOrders({ id: record.id,
      shop_order_no: result.data?.shopOrderNo ?? null,
      status: result.success ? "submitted" : "failed",
      fail_reason: result.success ? null : `${result.code} ${result.info ?? ""}`.trim(),
    })
    return new StepResponse({ success: result.success, record: updated })
  } catch (error) {
    const updated = await svc.updateBuckyDropShopOrders({ id: record.id, status: "unknown",
      fail_reason: "Submission outcome uncertain. Reconcile this partner reference in BuckyDrop before attempting another purchase.",
    })
    container.resolve("logger").warn(`[buckydrop] Exchange ${input.exchange_id} submission uncertain: ${error instanceof Error ? error.message : "unknown error"}`)
    return new StepResponse({ success: false, record: updated })
  }
})
