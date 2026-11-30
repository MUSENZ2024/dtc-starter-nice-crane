"use server"

import { hasAppliedPromotion } from "@lib/util/applied-promotion"
import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "./locale-actions"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId())
  fields ??=
    "*items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, *promotions, +shipping_methods.name, *payment_collection, *payment_collection.payment_sessions"

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      // Carts are customer-specific, rapidly changing state. Caching this
      // response allowed the drawer, header, and full cart page to disagree.
      cache: "no-store",
    })
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => cart)
    .catch(() => null)
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCart(undefined, "id,region_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag)

      return cart
    })
    .catch(medusaError)
}

export async function addToCart({
  variantId,
  quantity,
  countryCode,
}: {
  variantId: string
  quantity: number
  countryCode: string
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  // Skip the upfront cart lookup when we already trust the cookie's cart
  // id — that round trip to the backend is pure latency in the common case
  // where the cart already exists. Fall back to the slower
  // retrieve-or-create path only if this optimistic write fails.
  const existingCartId = await getCartId()

  if (existingCartId) {
    try {
      await createCartLineItem(existingCartId, variantId, quantity)
      await revalidateCartState()
      return
    } catch (error) {
      if (!isRecoverableStaleCartError(error)) {
        medusaError(error)
      }

      await resetCartState()
    }
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  await createCartLineItem(cart.id, variantId, quantity)
  await revalidateCartState()
}

/** Add both Duo selections in one Medusa workflow; all prices stay server-side. */
export async function addDuoToCart({ variantIds, model, requestId, countryCode }: {
  variantIds: string[]; model: "Boston" | "Arizona"; requestId: string; countryCode: string
}) {
  if (process.env.NODE_ENV === "development" && !["localhost", "127.0.0.1", "::1"].includes(new URL(process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL || "http://localhost:9000").hostname)) {
    throw new Error("The local Duo backend is not running. Please restart the local preview with its Medusa backend.")
  }
  if (variantIds.length !== 2 || variantIds.some(id => !id)) throw new Error("Choose a size for both pairs.")
  let cart = await getOrSetCart(countryCode)
  if (!cart) throw new Error("Unable to open your bag. Please try again.")
  const headers = await getAuthHeaders()
  const add = (cartId: string) => sdk.client.fetch<{ cart_id: string }>(`/store/carts/${cartId}/duo`, {
    method: "POST", headers, body: { variant_ids: variantIds, model, request_id: requestId },
  })
  try {
    await add(cart.id)
  } catch (error) {
    if (!isRecoverableStaleCartError(error)) medusaError(error)
    await resetCartState()
    cart = await getOrSetCart(countryCode)
    if (!cart) throw new Error("Unable to open your bag. Please try again.")
    await add(cart.id).catch(medusaError)
  }
  await revalidateCartState()
}

export async function updateLineItem({
  lineId,
  quantity,
}: {
  lineId: string
  quantity: number
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  try {
    await sdk.store.cart.updateLineItem(cartId, lineId, { quantity }, {}, headers)
    await revalidateCartState()
  } catch (error) {
    if (isRecoverableStaleCartError(error)) {
      await resetCartState()
      return
    }

    medusaError(error)
  }
}

export async function replaceLineItem({
  lineId,
  variantId,
  quantity,
  countryCode,
}: {
  lineId: string
  variantId: string
  quantity: number
  countryCode: string
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when replacing line item")
  }

  if (!variantId) {
    throw new Error("Missing variant ID when replacing line item")
  }

  const cart = await getOrSetCart(countryCode)

  if (!cart) {
    throw new Error("Error retrieving or creating cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  try {
    await sdk.store.cart.deleteLineItem(cart.id, lineId, {}, headers)
    await sdk.store.cart.createLineItem(
      cart.id,
      {
        variant_id: variantId,
        quantity,
      },
      {},
      headers
    )
    await revalidateCartState()
  } catch (error) {
    if (isRecoverableStaleCartError(error)) {
      await resetCartState()
      await addToCart({ variantId, quantity, countryCode })
      return
    }

    medusaError(error)
  }
}

export async function deleteLineItem(lineId: string) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  try {
    await sdk.store.cart.deleteLineItem(cartId, lineId, {}, headers)
    await revalidateCartState()
  } catch (error) {
    if (isCompletedCartError(error)) {
      await resetCartState()
      return
    }

    if (isPaymentSessionCleanupError(error)) {
      await resetCartState()

      const cart = await retrieveCart(cartId)
      const lineStillExists = cart?.items?.some((item) => item.id === lineId)

      if (!lineStillExists) {
        return
      }
    }

    medusaError(error)
  }
}

async function revalidateCartState() {
  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)

  const fulfillmentCacheTag = await getCacheTag("fulfillment")
  revalidateTag(fulfillmentCacheTag)
}

async function resetCartState() {
  await removeCartId()
  await revalidateCartState()
}

async function createCartLineItem(
  cartId: string,
  variantId: string,
  quantity: number
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart.createLineItem(
    cartId,
    {
      variant_id: variantId,
      quantity,
    },
    {},
    headers
  )
}

function isPaymentSessionCleanupError(error: unknown) {
  return getErrorMessage(error).includes("delete all payment sessions")
}

function isCompletedCartError(error: unknown) {
  return getErrorMessage(error).includes("already completed")
}

function isMissingCartError(error: unknown) {
  const message = getErrorMessage(error)
  return message.includes("cart") && message.includes("not found")
}

function isRecoverableStaleCartError(error: unknown) {
  return (
    isPaymentSessionCleanupError(error) ||
    isCompletedCartError(error) ||
    isMissingCartError(error)
  )
}

function getErrorMessage(error: unknown) {
  const message =
    error instanceof Error ? error.message : JSON.stringify(error)

  return message.toLowerCase()
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return resp
    })
    .catch(medusaError)
}

export async function refreshPaymentSession(
  cart: HttpTypes.StoreCart,
  sessionId: string,
  providerId: string
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.client.fetch(
    `/store/carts/${cart.id}/payment-sessions/${sessionId}`,
    {
      method: "DELETE",
      headers,
    }
  )

  const response = await sdk.store.payment.initiatePaymentSession(
    cart,
    { provider_id: providerId },
    {},
    headers
  )

  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag)

  return response
}

export type PromotionActionResult =
  | { success: true }
  | { success: false; error: string }

const PROMOTION_ERROR = "Code not recognised. Check it and try again."

export async function addPromotionCode(
  code: string
): Promise<PromotionActionResult> {
  const cartId = await getCartId()

  if (!cartId) {
    return { success: false, error: "Your bag could not be found. Refresh and try again." }
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  try {
    const { cart } = await sdk.store.cart.addPromotions(
      cartId,
      { promo_codes: [code.trim()] },
      {},
      headers
    )
    await revalidateCartState()
    if (!hasAppliedPromotion(cart, code)) {
      return {
        success: false,
        error: "This code has not reduced your total yet. Check its minimum spend and eligible items. For delivery offers, select a delivery method first.",
      }
    }
    return { success: true }
  } catch (error) {
    if (isRecoverableStaleCartError(error)) {
      await resetCartState()
      return {
        success: false,
        error: "Your bag changed in another session. Refresh and try again.",
      }
    }

    console.warn("[cart:promotion-rejected]", {
      cartId,
      codeLength: code.trim().length,
      message: getErrorMessage(error),
    })
    return { success: false, error: PROMOTION_ERROR }
  }
}

export async function removePromotionCode(
  code: string
): Promise<PromotionActionResult> {
  const cartId = await getCartId()

  if (!cartId) {
    return { success: false, error: "Your bag could not be found. Refresh and try again." }
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  try {
    await sdk.store.cart.removePromotions(
      cartId,
      { promo_codes: [code] },
      {},
      headers
    )
    await revalidateCartState()
    return { success: true }
  } catch (error) {
    console.warn("[cart:promotion-remove-failed]", {
      cartId,
      message: getErrorMessage(error),
    })
    return {
      success: false,
      error: "That code could not be removed. Refresh and try again.",
    }
  }
}

export async function applyGiftCard(code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   revalidateTag("cart")
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  codeToRemove: string,
  giftCards: any[]
  // giftCards: GiftCard[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       revalidateTag("cart")
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  const result = await addPromotionCode(code)
  return result.success ? undefined : result.error
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const data = {
      shipping_address: {
        first_name: formData.get("shipping_address.first_name"),
        last_name: formData.get("shipping_address.last_name"),
        address_1: formData.get("shipping_address.address_1"),
        address_2: "",
        company: formData.get("shipping_address.company"),
        postal_code: formData.get("shipping_address.postal_code"),
        city: formData.get("shipping_address.city"),
        country_code: formData.get("shipping_address.country_code"),
        province: formData.get("shipping_address.province"),
        phone: formData.get("shipping_address.phone"),
      },
      email: formData.get("email"),
    } as any

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: formData.get("billing_address.first_name"),
        last_name: formData.get("billing_address.last_name"),
        address_1: formData.get("billing_address.address_1"),
        address_2: "",
        company: formData.get("billing_address.company"),
        postal_code: formData.get("billing_address.postal_code"),
        city: formData.get("billing_address.city"),
        country_code: formData.get("billing_address.country_code"),
        province: formData.get("billing_address.province"),
        phone: formData.get("billing_address.phone"),
      }
    await updateCart(data)
  } catch (e: any) {
    return e.message
  }

  redirect(
    `/${formData.get("shipping_address.country_code")}/checkout?step=delivery`
  )
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag)
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag)

    removeCartId()
    redirect(`/order/${cartRes?.order.id}/confirmed`)
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag)
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag)

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag)

  redirect(currentPath)
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    cache: "force-cache",
  })
}
