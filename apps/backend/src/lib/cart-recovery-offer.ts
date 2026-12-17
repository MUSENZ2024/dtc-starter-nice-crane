import type { MedusaContainer } from "@medusajs/framework/types"
import { MARKETING_MODULE } from "../modules/marketing"
import type MarketingModuleService from "../modules/marketing/service"
export type RecoveryOffer = { code: string; amount: number; amount_type: "fixed" | "percentage"; currency_code: string; minimum_spend: number; expires_at: string }
const ids = (value: any): string[] => Array.isArray(value?.ids) ? value.ids : []
export async function existingRecoveryOffer(container: MedusaContainer, cart: any): Promise<RecoveryOffer | null> {
  if (!cart.email) return null
  const marketing: MarketingModuleService = container.resolve(MARKETING_MODULE)
  const [subscriber] = await marketing.listMarketingSubscribers({ email_normalized: cart.email.trim().toLowerCase() }, { take: 1 })
  if (!subscriber || subscriber.status !== "subscribed") return null
  const query = container.resolve("query")
  const { data: orders } = await query.graph({ entity: "order", fields: ["id"], filters: { email: cart.email }, pagination: { take: 1 } })
  if (orders.length) return null
  const issued = await marketing.listMarketingOfferIssuances({ subscriber_id: subscriber.id, status: "active" }, { take: 20 })
  for (const issuance of issued) {
    if (new Date(issuance.expires_at).getTime() <= Date.now() || issuance.redeemed_at) continue
    const offer = await marketing.retrieveMarketingOffer(issuance.offer_id)
    if (offer.status !== "active" || offer.currency_code.toLowerCase() !== cart.currency_code?.toLowerCase()) continue
    if (subscriber.customer_id && cart.customer_id !== subscriber.customer_id) continue
    if (!offer.combinable && (cart.promotions || []).some((p: any) => p.code !== issuance.code)) continue
    const eligible = (cart.items || []).filter((item: any) => {
      if (/^shipping protection$/i.test(item.product_title || item.title || "")) return false
      const p = item.variant?.product || {}
      return !ids(offer.excluded_product_ids).includes(item.product_id || p.id)
        && !(p.categories || []).some((v: any) => ids(offer.excluded_category_ids).includes(v.id))
        && !(p.tags || []).some((v: any) => ids(offer.excluded_tag_ids).includes(v.id))
    })
    if (!eligible.length || Number(cart.item_subtotal) < Number(offer.minimum_spend)) continue
    const { data: promotions } = await query.graph({ entity: "promotion", fields: ["id", "status", "limit", "used", "campaign.ends_at"], filters: { id: issuance.promotion_id } })
    const promotion = promotions[0] as any
    if (!promotion || promotion.status !== "active" || (promotion.limit && promotion.used >= promotion.limit)) continue
    if (promotion.campaign?.ends_at && new Date(promotion.campaign.ends_at).getTime() <= Date.now()) continue
    return { code: issuance.code, amount: Number(offer.amount), amount_type: offer.amount_type as RecoveryOffer["amount_type"], currency_code: offer.currency_code, minimum_spend: Number(offer.minimum_spend), expires_at: new Date(issuance.expires_at).toISOString() }
  }
  return null
}
export const offerValue = (offer: RecoveryOffer) => offer.amount_type === "percentage" ? `${offer.amount}%` : new Intl.NumberFormat("en-NZ", { style: "currency", currency: offer.currency_code }).format(offer.amount)
