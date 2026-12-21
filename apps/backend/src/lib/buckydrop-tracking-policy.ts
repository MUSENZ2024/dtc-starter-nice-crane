export const BUCKYDROP_TRACKING_DELAY_MS = 24 * 60 * 60 * 1000
export const MUSE_TRACKING_URL = "https://musenz.com/track"

export type BuckyTraceNode = { recordTime?: number | null; description?: string | null }
export type BuckyTracking = {
  traceNo?: string | null
  traceStatus?: number | null
  originTraceInfo?: { traceNodes?: BuckyTraceNode[] | null } | null
  destinationTraceInfo?: { traceNodes?: BuckyTraceNode[] | null } | null
}
export type ParcelTrackingState = {
  tracking_number: string
  first_seen_at: string
  synced_at?: string
  fulfillment_id?: string
  reason?: string
  last_error?: string
  last_checked_at?: string
  fulfillment_ids?: string[]
  notification_state?: "pending" | "queued" | "accepted" | "not_needed"
  notification_queued_at?: string
  notification_accepted_at?: string
  carrier_scan_verified_at?: string
}

// Fail closed: a label, manifest or electronic pre-advice is not carrier custody.
const PRE_ADVICE = /information received|shipment information|on (?:the|its) way to (?:the )?carrier|will be|expected|scheduled|accepted by (?:the )?(?:sender|seller|shipper)|shipment (?:created|registered)|electronic|pre[- ]?advi|label|manifest|awaiting|waiting|not (?:yet )?received|not picked|order (?:created|received|processed)|booking|数据|信息|预报|面单|待揽|未揽|等待/i
const PHYSICAL_SCAN = /\b(?:accepted (?:by (?:the )?(?:carrier|post|courier)|at)|collected|picked up|received by (?:the )?(?:carrier|post|courier)|arrival at|arrived at|departed|departure from|processed at|processed through|in transit|out for delivery|delivered|handed over to (?:the )?(?:carrier|post|courier))\b|中国邮政已收取邮件|已揽收|已收寄|已收件|已揽件|离开|到达|妥投|投递|已签收/i

export function hasPhysicalCarrierScan(tracking: BuckyTracking, now = Date.now()): boolean {
  if (![1, 2, 3, 4, 5].includes(tracking.traceStatus ?? 0)) return false
  const nodes = [
    ...(tracking.originTraceInfo?.traceNodes ?? []),
    ...(tracking.destinationTraceInfo?.traceNodes ?? []),
  ]
  return nodes.some(node => {
    const time = Number(node.recordTime)
    const description = node.description?.trim() ?? ""
    return Number.isFinite(time) && time > 0 && time <= now &&
      !PRE_ADVICE.test(description) && PHYSICAL_SCAN.test(description)
  })
}

export function observeParcelTracking(
  previous: ParcelTrackingState | undefined,
  trackingNumber: string,
  now = Date.now()
): ParcelTrackingState {
  const number = trackingNumber.trim()
  return previous?.tracking_number === number
    ? { ...previous }
    : { tracking_number: number, first_seen_at: new Date(now).toISOString() }
}

export function trackingReleaseReason(
  state: ParcelTrackingState,
  tracking: BuckyTracking,
  parcelStatus: number | null | undefined,
  now = Date.now()
): string {
  if (state.synced_at) return "already_synced"
  if (!state.tracking_number || tracking.traceNo?.trim() !== state.tracking_number) return "tracking_mismatch"
  const firstSeen = Date.parse(state.first_seen_at)
  if (!Number.isFinite(firstSeen) || now - firstSeen < BUCKYDROP_TRACKING_DELAY_MS) return "waiting_24_hours"
  if (![3, 4].includes(parcelStatus ?? 0)) return "waiting_for_shipment"
  return hasPhysicalCarrierScan(tracking, now) ? "ready" : "waiting_for_carrier_scan"
}

export type ParcelItem = { orderCode?: string | null; skuCode?: string | null; packageQuantity?: number | null }
export type MuseTrackingItem = { id: string; variant_id?: string | null }

export function matchParcelItems(
  lines: ParcelItem[],
  orderCodes: string[],
  orderItems: MuseTrackingItem[],
  maps: { variant_id: string; sku_code: string }[]
): { id: string; quantity: number }[] {
  const quantities = new Map<string, number>()
  const ownLines = lines.filter(line => line.orderCode && orderCodes.includes(line.orderCode))
  if (!ownLines.length) throw new Error("Parcel has no verifiable items for this BuckyDrop order")
  for (const line of ownLines) {
    const matches = orderItems.filter(item => maps.some(map =>
      map.variant_id === item.variant_id && map.sku_code === line.skuCode))
    const quantity = Number(line.packageQuantity)
    if (matches.length !== 1 || !Number.isInteger(quantity) || quantity <= 0) {
      throw new Error("Parcel item mapping is missing or ambiguous; manual review required")
    }
    quantities.set(matches[0].id, (quantities.get(matches[0].id) ?? 0) + quantity)
  }
  return Array.from(quantities, ([id, quantity]) => ({ id, quantity }))
}
