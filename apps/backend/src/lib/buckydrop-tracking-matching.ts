export type TrackingItem = {
  id: string; variant_id?: string | null; title?: string | null; product_title?: string | null
  variant_title?: string | null; quantity?: unknown; detail?: { quantity?: unknown } | null
}
export type SupplierLine = { orderCode?: string | null; skuCode?: string | null; bdSkuCode?: string | null; packageQuantity?: number | null; productName?: string | null; specifications?: string | null }
export type PurchaseOrder = { orderCode?: string; poOrderDetails?: SupplierLine[] | null }
export type ItemBinding = { source: string; item_id: string }
const norm = (s?: string | null) => (s ?? "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim()
export const sourceKey = (line: SupplierLine) => `${line.orderCode}:${line.bdSkuCode || line.skuCode}`
export function quantity(value: unknown): number {
  if (value && typeof value === "object") {
    const v = value as { numeric?: unknown; numeric_?: unknown; value?: unknown }
    return Number(v.numeric ?? v.numeric_ ?? v.value)
  }
  return Number(value)
}

// Bind only within the verified partner order. Historical purchase names survive
// catalogue/SKU edits. Never fall back to matching a size across different products.
export function resolveParcelItems(
  lines: SupplierLine[], pos: PurchaseOrder[], items: TrackingItem[],
  maps: { variant_id: string; sku_code: string }[], bindings: ItemBinding[] = [],
  snapshot?: { muse_item_bindings?: { item_id: string; sku_code: string }[] } | null,
) {
  const ownCodes = new Set(pos.flatMap(p => p.orderCode ? [p.orderCode] : []))
  const sourceLines = pos.flatMap(po => (po.poOrderDetails ?? []).map(line => ({ ...line, orderCode: po.orderCode })))
  const result = new Map<string, number>()
  const resolved: ItemBinding[] = []
  const own = lines.filter(line => ownCodes.has(line.orderCode ?? ""))
  if (!own.length) throw new Error("Parcel has no verified purchase lines for this partner order")
  for (const line of own) {
    if (!line.skuCode && !line.bdSkuCode) throw new Error("Parcel supplier SKU is missing")
    const key = sourceKey(line)
    const saved = bindings.filter(b => b.source === key)
    let candidates = saved.length ? items.filter(i => saved.some(b => b.item_id === i.id)) : []
    if (saved.length && candidates.length !== 1) throw new Error(`Saved parcel item binding is invalid: ${key}`)
    const historical = sourceLines.filter(s => s.orderCode === line.orderCode &&
      ((line.bdSkuCode && s.bdSkuCode === line.bdSkuCode) || (line.skuCode && s.skuCode === line.skuCode)))
    const names = new Set(historical.map(s => norm(s.productName)).filter(Boolean))
    const named = items.filter(i => names.has(norm(i.product_title)) || names.has(norm(i.title)))
    if (!candidates.length && snapshot?.muse_item_bindings?.length) {
      candidates = items.filter(i => snapshot.muse_item_bindings?.some(b => b.item_id === i.id && b.sku_code === line.skuCode))
    }
    if (!candidates.length) {
      const mapped = items.filter(i => maps.some(m => m.variant_id === i.variant_id && m.sku_code === line.skuCode))
      // Corroborate mutable mappings with the original product name when present.
      const supported = names.size ? mapped.filter(i => named.includes(i)) : mapped
      if (supported.length === 1) candidates = supported
    }
    if (!candidates.length && named.length === 1) candidates = named
    if (!candidates.length && named.length > 1) {
      const specs = historical.map(s => norm(s.specifications))
      candidates = named.filter(i => {
        const variant = norm(i.variant_title)
        return variant && specs.some(spec => spec === variant || ` ${spec} `.includes(` ${variant} `))
      })
    }
    // One physical order line and one source SKU are an unambiguous association,
    // even for legacy records without a catalogue mapping or saved names.
    const uniqueSkus = new Set(sourceLines.map(s => s.bdSkuCode || s.skuCode).filter(Boolean))
    if (!candidates.length && !names.size && items.length === 1 && uniqueSkus.size === 1) candidates = items
    if (candidates.length !== 1) throw new Error(`Parcel item mapping needs review: ${key}; candidates=${candidates.length}`)
    const q = quantity(line.packageQuantity)
    if (!Number.isInteger(q) || q <= 0) throw new Error(`Invalid parcel item quantity: ${key}`)
    const item = candidates[0]
    const total = (result.get(item.id) ?? 0) + q
    if (total > quantity(item.detail?.quantity ?? item.quantity)) throw new Error(`Parcel exceeds purchased quantity for ${item.id}`)
    result.set(item.id, total)
    resolved.push({ source: key, item_id: item.id })
  }
  return { items: Array.from(result, ([id, quantity]) => ({ id, quantity })), bindings: resolved }
}

export type TrackingFulfillment = {
  id: string; shipped_at?: string | null; canceled_at?: string | null; provider_id?: string | null
  location_id?: string | null; shipping_option_id?: string | null; metadata?: Record<string, unknown> | null
  labels?: { id?: string; tracking_number?: string; tracking_url?: string; label_url?: string }[]
  items?: { line_item_id?: string | null; quantity: unknown }[]
}
export type ItemQuantity = { id: string; quantity: number }
export function allocateParcel(items: ItemQuantity[], fulfillments: TrackingFulfillment[], number: string, code: string, orderItems: TrackingItem[]) {
  const remaining = new Map(items.map(i => [i.id, i.quantity]))
  const allocations: { fulfillment: TrackingFulfillment; items: ItemQuantity[]; remainder: ItemQuantity[]; alreadyShipped: boolean }[] = []
  const active = fulfillments.filter(f => !f.canceled_at).sort((a, b) =>
    Number(Boolean(b.labels?.some(l => l.tracking_number === number))) - Number(Boolean(a.labels?.some(l => l.tracking_number === number))) || a.id.localeCompare(b.id))
  for (const f of active) {
    const owner = f.metadata?.buckydrop_package_code
    if (owner && owner !== code) continue
    const labeled = f.labels?.some(l => l.tracking_number?.trim())
    if (f.shipped_at && labeled && !f.labels?.some(l => l.tracking_number === number)) continue
    if (!f.shipped_at && labeled && !f.labels?.every(l => !l.tracking_number || l.tracking_number === number)) continue
    const selected: ItemQuantity[] = [], remainder: ItemQuantity[] = []
    for (const line of f.items ?? []) {
      if (!line.line_item_id) throw new Error("Fulfillment has an unidentified line item")
      const q = quantity(line.quantity)
      if (!Number.isInteger(q) || q <= 0) throw new Error("Fulfillment has an invalid item quantity")
      const take = Math.min(q, remaining.get(line.line_item_id) ?? 0)
      if (take) selected.push({ id: line.line_item_id, quantity: take })
      if (q > take) remainder.push({ id: line.line_item_id, quantity: q - take })
    }
    if (!selected.length) continue
    if (f.shipped_at && remainder.length) throw new Error("A shipped fulfillment covers more than this parcel; manual review required")
    if (remainder.length && (f.shipped_at || labeled || f.provider_id !== "manual_manual")) {
      throw new Error("Only unlabeled, unshipped manual fulfillments can be split automatically")
    }
    for (const i of selected) remaining.set(i.id, (remaining.get(i.id) ?? 0) - i.quantity)
    allocations.push({ fulfillment: f, items: selected, remainder, alreadyShipped: Boolean(f.shipped_at) })
  }
  const create = Array.from(remaining, ([id, quantity]) => ({ id, quantity })).filter(i => i.quantity > 0)
  for (const i of create) {
    const total = quantity(orderItems.find(line => line.id === i.id)?.detail?.quantity ?? orderItems.find(line => line.id === i.id)?.quantity)
    const allocated = active.flatMap(f => f.items ?? []).filter(l => l.line_item_id === i.id).reduce((sum, l) => sum + quantity(l.quantity), 0)
    if (!Number.isFinite(total) || i.quantity > total - allocated) throw new Error(`Existing fulfillment has conflicting tracking or quantity for ${i.id}`)
  }
  return { allocations, create }
}
