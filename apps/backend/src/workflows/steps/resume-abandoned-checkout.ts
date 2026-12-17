import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk"
import { MedusaError, PromotionActions } from "@medusajs/framework/utils"
import { updateCartPromotionsWorkflow, listShippingOptionsForCartWorkflow, refreshCartItemsWorkflow, confirmVariantInventoryWorkflow } from "@medusajs/medusa/core-flows"
import { ABANDONED_CART_MODULE } from "../../modules/abandoned-cart"
import type AbandonedCartModuleService from "../../modules/abandoned-cart/service"
import { recoveryCart } from "../../lib/cart-recovery-cart"
import { existingRecoveryOffer } from "../../lib/cart-recovery-offer"
import { nextCheckoutStep } from "../../lib/cart-recovery-policy"

type ResumeResult = { next_step: string; cart_id: string; offer_applied: boolean; notice?: string; refreshed?: boolean }

export const resumeAbandonedCheckoutStep = createStep("resume-abandoned-checkout", async ({ cart_id, tracking_token }: { cart_id: string; tracking_token: string }, { container }) => {
  const service: AbandonedCartModuleService = container.resolve(ABANDONED_CART_MODULE)
  const [event] = await service.listAbandonedCartEmailEvents({ tracking_token }, { take: 1 })
  if (!event || event.cart_id !== cart_id || event.status !== "sent" || !event.sent_at || Date.now() - new Date(event.sent_at).getTime() > 30 * 86400000) {
    throw new MedusaError(MedusaError.Types.NOT_FOUND, "This checkout recovery link is invalid or expired.")
  }
  const campaign = await service.retrieveAbandonedCartCampaign(event.campaign_id)
  let cart = await recoveryCart(container, cart_id)
  if (!cart || cart.completed_at || !cart.items?.length || cart.email?.trim().toLowerCase() !== campaign.email.trim().toLowerCase()) {
    throw new MedusaError(MedusaError.Types.NOT_ALLOWED, "This checkout is no longer available.")
  }
  await refreshCartItemsWorkflow(container).run({ input: { cart_id } })
  cart = await recoveryCart(container, cart_id)
  const variantIds = cart.items.map((item: any) => item.variant_id).filter(Boolean)
  const { data: variants } = await container.resolve("query").graph({ entity: "variant", fields: ["id", "manage_inventory", "allow_backorder", "inventory_items.inventory_item_id", "inventory_items.required_quantity", "inventory_items.inventory.requires_shipping", "inventory_items.inventory.location_levels.stocked_quantity", "inventory_items.inventory.location_levels.reserved_quantity", "inventory_items.inventory.location_levels.raw_stocked_quantity", "inventory_items.inventory.location_levels.raw_reserved_quantity", "inventory_items.inventory.location_levels.stock_locations.id", "inventory_items.inventory.location_levels.stock_locations.sales_channels.id"], filters: { id: variantIds } })
  try {
    await confirmVariantInventoryWorkflow(container).run({ input: { sales_channel_id: cart.sales_channel_id, variants: variants as any, items: cart.items.filter((i: any) => i.variant_id).map((i: any) => ({ variant_id: i.variant_id, quantity: i.quantity })) } })
  } catch (error) {
    if (!(error instanceof MedusaError)) throw error
    return new StepResponse<ResumeResult>({ next_step: "cart", cart_id, offer_applied: false, notice: "review_availability" })
  }
  const offer = await existingRecoveryOffer(container, cart)
  const codes = (cart.promotions || []).map((p: any) => p.code).filter(Boolean)
  const refresh = await updateCartPromotionsWorkflow(container).run({ input: { cart_id, promo_codes: offer ? [offer.code] : codes, action: offer ? PromotionActions.ADD : PromotionActions.REPLACE, force_refresh_payment_collection: true } })
  cart = await recoveryCart(container, cart_id)
  let next_step = nextCheckoutStep(cart)
  // Revalidate saved delivery against current options, not just the presence of an old row.
  if (next_step === "payment") {
    const { result: options } = await listShippingOptionsForCartWorkflow(container).run({ input: { cart_id } })
    const valid = new Set((options || []).map((option: any) => option.id))
    if (!cart.shipping_methods.every((method: any) => valid.has(method.shipping_option_id))) next_step = "delivery"
  }
  await service.updateAbandonedCartEmailEvents({ id: event.id, clicked_at: event.clicked_at || new Date() })
  await service.updateAbandonedCartCampaigns({ id: campaign.id, clicked_at: campaign.clicked_at || new Date() })
  const offer_applied = Boolean(offer && (cart.promotions || []).some((p: any) => p.code === offer.code) && Number(cart.discount_total) > 0)
  return new StepResponse<ResumeResult>({ next_step, offer_applied, cart_id, refreshed: Boolean(refresh) })
})
