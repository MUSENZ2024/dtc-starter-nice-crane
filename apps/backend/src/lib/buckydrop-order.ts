import { MedusaError } from "@medusajs/framework/utils"

type Address = {
  first_name?: string | null
  last_name?: string | null
  address_1?: string | null
  address_2?: string | null
  city?: string | null
  province?: string | null
  postal_code?: string | null
  country_code?: string | null
  phone?: string | null
}

export type OrderForBuckyDrop = {
  id: string
  display_id?: number | null
  email?: string | null
  currency_code: string
  shipping_address?: Address | null
  items?:
    | {
        id: string
        title?: string | null
        product_title?: string | null
        product_id?: string | null
        product_handle?: string | null
        variant_id?: string | null
        quantity?: unknown
        detail?: { quantity?: unknown } | null
        unit_price: unknown
        thumbnail?: string | null
      }[]
    | null
}

export type VariantMapRow = {
  variant_id: string
  platform: string
  spu_code: string
  sku_code: string
  product_link?: string | null
  supplier_attribute?: string | null
  cost_cny: number | string | { toString(): string }
}

const COUNTRY_NAMES: Record<string, string> = { nz: "New Zealand", au: "Australia" }

// Fallback contact phone when a customer's shipping address has none; BuckyDrop requires one.
const FALLBACK_SHIPPING_PHONE = "0224741903"

// Medusa money/quantity fields can arrive as numbers, strings or BigNumber-shaped objects.
const toNumber = (v: unknown): number => {
  if (v === null || v === undefined || v === "") return NaN
  if (typeof v === "number") return v
  if (typeof v === "object") {
    const o = v as { numeric?: unknown; numeric_?: unknown; value?: unknown }
    return toNumber(o.numeric ?? o.numeric_ ?? o.value ?? String(v))
  }
  return Number(v)
}

// partnerOrderNo: <=32 chars, unique per account. Duplicates are rejected, never merged.
export const partnerOrderNoFor = (order: OrderForBuckyDrop) =>
  `MUSE-${order.display_id ?? order.id}`.slice(0, 32)

type BuckyDropOrderItem = NonNullable<OrderForBuckyDrop["items"]>[number]

const normalizeProtectionName = (value?: string | null) =>
  (value ?? "").trim().toLowerCase().replace(/[\s_-]+/g, " ")

export function isBuckyDropShippingProtection(item: BuckyDropOrderItem): boolean {
  // Stable IDs cover historical lines whose display title was later changed.
  if (item.product_id === "prod_01KTX62PPD4TF6AYBE5EDGQ9JK" ||
      item.variant_id === "variant_01KTX62PTMAH55ARCGGA1N03FS") return true
  if (normalizeProtectionName(item.product_handle) === "shipping protection") return true
  // Older line snapshots may have no product handle or product ID.
  return normalizeProtectionName(item.product_title) === "shipping protection" ||
    (!item.product_title?.trim() && normalizeProtectionName(item.title) === "shipping protection")
}

export const buckyDropPhysicalItems = (order: OrderForBuckyDrop) =>
  (order.items ?? []).filter((item) => !isBuckyDropShippingProtection(item))

export function buildShopOrderPayload(
  order: OrderForBuckyDrop,
  maps: VariantMapRow[],
  opts: { logisticsServiceCode?: string } = {}
): Record<string, unknown> {
  const a = order.shipping_address
  if (!a?.address_1 || !a.city || !a.country_code || !a.first_name) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Order ${order.id} has an incomplete shipping address`)
  }
  const phone = a.phone || FALLBACK_SHIPPING_PHONE
  const byVariant = new Map(maps.map((m) => [m.variant_id, m]))
  // MUSE shipping protection is a service, never a supplier purchase line.
  // Filter before SKU validation as well as before building productList.
  const items = buckyDropPhysicalItems(order)
  const missing = items.filter((i) => !i.variant_id || !byVariant.has(i.variant_id))
  if (missing.length) {
    throw new MedusaError(
      MedusaError.Types.INVALID_DATA,
      `Unmapped variants (no BuckyDrop SKU): ${missing.map((i) => i.variant_id ?? i.id).join(", ")}`
    )
  }
  if (!items.length) {
    throw new MedusaError(MedusaError.Types.INVALID_DATA, `Order ${order.id} has no physical items to send to BuckyDrop`)
  }
  // Never send a purchase order without a real quantity and price: fail instead of guessing.
  const lines = items.map((i) => {
    const quantity = toNumber(i.detail?.quantity ?? i.quantity)
    const unitPrice = toNumber(i.unit_price)
    const cost = toNumber(byVariant.get(i.variant_id!)!.cost_cny.toString())
    if (!Number.isInteger(quantity) || quantity < 1) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Item ${i.id} has no valid quantity`)
    }
    if (!Number.isFinite(unitPrice) || unitPrice < 0 || !Number.isFinite(cost) || cost <= 0) {
      throw new MedusaError(MedusaError.Types.INVALID_DATA, `Item ${i.id} has no valid price or supplier cost`)
    }
    return { item: i, quantity, unitPrice, cost }
  })
  const cc = a.country_code.toUpperCase()
  // Some supplier SKUs bundle several sizes into one listing and need a human remark
  // to say which one was ordered (flagged on the variant map as "... - REMARK: ...").
  // Surface those on the order-level remark, since that's what BuckyDrop operations
  // staff read, not the per-line productAttribute.
  const remarks = lines
    .map(({ item: i }) => byVariant.get(i.variant_id!)!.supplier_attribute ?? "")
    .filter((attr) => attr.includes("REMARK:"))
  return {
    partnerOrderNo: partnerOrderNoFor(order),
    partnerOrderNoName: `MUSE order #${order.display_id ?? order.id}`.slice(0, 64),
    contactName: [a.first_name, a.last_name].filter(Boolean).join(" ").slice(0, 100),
    contactPhone: phone,
    email: order.email ?? undefined,
    country: COUNTRY_NAMES[a.country_code.toLowerCase()] ?? cc,
    countryCode: cc,
    // NZ addresses often have no province; BuckyDrop requires one, so use the region if set, else the city.
    province: a.province || a.city,
    city: a.city,
    detailAddress: [a.address_1, a.address_2].filter(Boolean).join(", ").slice(0, 500),
    postCode: a.postal_code ?? undefined,
    partnerSaleCurrency: order.currency_code.toUpperCase(),
    orderDeliveryLogistics: opts.logisticsServiceCode,
    orderRemark: remarks.length ? remarks.join("; ").slice(0, 500) : undefined,
    productList: lines.map(({ item: i, quantity, unitPrice, cost }) => {
      const m = byVariant.get(i.variant_id!)!
      return {
        productName: (i.product_title ?? i.title ?? "Item").slice(0, 500),
        productAttribute: m.supplier_attribute ?? undefined, // supplier's size/colour, NOT MUSE's
        productCount: quantity,
        productImage: i.thumbnail ?? undefined,
        skuCode: m.sku_code,
        spuCode: m.spu_code,
        platform: m.platform,
        productLink: m.product_link ?? undefined,
        productPrice: cost, // CNY yuan; BuckyDrop does NOT convert
        partnerSalePrice: unitPrice, // MUSE selling price, order currency, major units
      }
    }),
  }
}
