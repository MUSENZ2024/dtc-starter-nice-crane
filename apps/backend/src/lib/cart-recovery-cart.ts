import type { MedusaContainer } from "@medusajs/framework/types"
import { resolveLineItemImages } from "./resolve-line-item-image"
import type { AbandonedCartSnapshot } from "./abandoned-cart-email"
export const RECOVERY_CART_FIELDS = ["id", "sales_channel_id", "discount_total", "email", "customer_id", "completed_at", "metadata", "currency_code", "total", "item_subtotal", "updated_at", "created_at", "shipping_address.*", "billing_address.*", "shipping_methods.*", "promotions.*", "payment_collection.*", "items.*", "items.variant.*", "items.variant.images.id", "items.variant.product.*", "items.variant.product.images.*", "items.variant.product.categories.id", "items.variant.product.tags.id"]
export async function recoveryCart(container: MedusaContainer, id: string) {
  const { data } = await container.resolve("query").graph({ entity: "cart", fields: RECOVERY_CART_FIELDS, filters: { id } })
  return data[0] as any
}
export async function currentRecoverySnapshot(container: MedusaContainer, cart: any, previous: AbandonedCartSnapshot): Promise<AbandonedCartSnapshot> {
  const thumbnails = await resolveLineItemImages(cart.items || [], container.resolve("query"))
  return { ...previous, email: cart.email, total: Number(cart.total), updated_at: new Date(cart.updated_at).toISOString(), shipping_address: cart.shipping_address, shipping_methods: cart.shipping_methods, payment_collection: cart.payment_collection,
    items: (cart.items || []).map((i: any) => ({ id: i.id, title: i.product_title || i.title, variantTitle: i.variant_title, quantity: Number(i.quantity), unitPrice: Number(i.unit_price), thumbnail: thumbnails[i.id] })),
    item_count: (cart.items || []).reduce((n: number, i: any) => n + Number(i.quantity), 0),
  }
}
