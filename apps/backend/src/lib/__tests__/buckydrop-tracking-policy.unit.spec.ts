import {
  BUCKYDROP_TRACKING_DELAY_MS, MUSE_TRACKING_URL, hasPhysicalCarrierScan,
  matchParcelItems, observeParcelTracking, trackingReleaseReason,
} from "../buckydrop-tracking-policy"

const now = Date.UTC(2026, 11, 7, 12)
const tracking = (description = "Shipment accepted by carrier") => ({
  traceNo: "EB123CN", traceStatus: 1,
  originTraceInfo: { traceNodes: [{ description, recordTime: now - 1000 }] },
})
const state = { tracking_number: "EB123CN", first_seen_at: new Date(now - BUCKYDROP_TRACKING_DELAY_MS).toISOString() }

describe("BuckyDrop customer tracking release", () => {
  it("requires both 24 hours and a physical scan", () => {
    expect(trackingReleaseReason(state, tracking(), 3, now)).toBe("ready")
    expect(trackingReleaseReason(state, tracking(), 3, now - 1)).toBe("waiting_24_hours")
    expect(trackingReleaseReason(state, tracking("Electronic shipment information received"), 3, now)).toBe("waiting_for_carrier_scan")
    expect(trackingReleaseReason(state, tracking(), 2, now)).toBe("waiting_for_shipment")
    expect(MUSE_TRACKING_URL).toBe("https://musenz.com/track")
  })
  it.each(["Label created", "Shipment information received", "Awaiting carrier pickup", "Not yet received by carrier", "Pre-advice received", "包裹信息已收到", "Manifest accepted", "Shipment accepted by seller", "Parcel on the way to carrier warehouse", "Shipment will be in transit once received"])("does not treat %s as a scan", description => {
    expect(hasPhysicalCarrierScan(tracking(description), now)).toBe(false)
  })
  it("requires a valid timestamp and a usable trace state", () => {
    expect(hasPhysicalCarrierScan({ ...tracking(), traceStatus: 9 }, now)).toBe(false)
    expect(hasPhysicalCarrierScan({ ...tracking(), originTraceInfo: null }, now)).toBe(false)
    expect(hasPhysicalCarrierScan({ ...tracking(), originTraceInfo: { traceNodes: [{ description: "Collected", recordTime: now + 1000 }] } }, now)).toBe(false)
  })
  it("accepts physical scans from either leg, including Chinese carrier events", () => {
    expect(hasPhysicalCarrierScan(tracking("已收寄"), now)).toBe(true)
    expect(hasPhysicalCarrierScan(tracking("中国邮政已收取邮件【Translation】China Post has received the mail"), now)).toBe(true)
    expect(hasPhysicalCarrierScan({ traceStatus: 2, destinationTraceInfo: tracking("Out for delivery").originTraceInfo }, now)).toBe(true)
  })
  it("keeps first observation and resets the delay for a replacement number", () => {
    expect(observeParcelTracking(state, " EB123CN ", now)).toEqual(state)
    const changed = observeParcelTracking({ ...state, synced_at: "old" }, "NEW123", now)
    expect(changed.first_seen_at).toBe(new Date(now).toISOString())
    expect(changed.synced_at).toBeUndefined()
    expect(trackingReleaseReason(changed, { ...tracking(), traceNo: "NEW123" }, 3, now)).toBe("waiting_24_hours")
  })
  it("rejects invalid clocks, conflicting numbers and repeat release", () => {
    expect(trackingReleaseReason({ ...state, first_seen_at: "invalid" }, tracking(), 3, now)).toBe("waiting_24_hours")
    expect(trackingReleaseReason(state, { ...tracking(), traceNo: "other" }, 3, now)).toBe("tracking_mismatch")
    expect(trackingReleaseReason({ ...state, synced_at: "done" }, tracking(), 3, now)).toBe("already_synced")
  })
  it("maps only this order's parcel quantities, excluding consolidated orders", () => {
    expect(matchParcelItems([
      { orderCode: "PO1", skuCode: "sku1", packageQuantity: 1 },
      { orderCode: "OTHER", skuCode: "sku1", packageQuantity: 9 },
    ], ["PO1"], [{ id: "item1", variant_id: "v1" }], [{ variant_id: "v1", sku_code: "sku1" }]))
      .toEqual([{ id: "item1", quantity: 1 }])
  })
  it("holds ambiguous and missing parcel mappings", () => {
    const line = [{ orderCode: "PO1", skuCode: "sku1", packageQuantity: 1 }]
    const items = [{ id: "i1", variant_id: "v1" }, { id: "i2", variant_id: "v2" }]
    const maps = [{ variant_id: "v1", sku_code: "sku1" }, { variant_id: "v2", sku_code: "sku1" }]
    expect(() => matchParcelItems(line, ["PO1"], items, maps)).toThrow(/ambiguous/)
    expect(() => matchParcelItems(line, [], items, maps)).toThrow(/verifiable/)
  })
})
