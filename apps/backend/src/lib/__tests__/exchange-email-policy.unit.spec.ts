import { exchangePreparingDue, exchangeEmailKey, buckyDropReplacementArrivedNz } from "../exchange-email-policy"
describe("Exchange email timing and BuckyDrop arrival", () => {
  const now = Date.UTC(2026, 11, 17, 12)
  it("schedules preparing 24 hours after exchange confirmation, not order placement", () => {
    expect(exchangePreparingDue(new Date(now), now + 86400000 - 1)).toBe(false)
    expect(exchangePreparingDue(new Date(now), now + 86400000)).toBe(true)
    expect(exchangePreparingDue("invalid", now)).toBe(false)
  })
  it("keeps stage, exchange and parcel keys independent", () => {
    const keys = [exchangeEmailKey("e1", "confirmed"), exchangeEmailKey("e2", "confirmed"), exchangeEmailKey("e1", "shipped", "p1"), exchangeEmailKey("e1", "shipped", "p2"), exchangeEmailKey("e1", "arrived_nz", "p1")]
    expect(new Set(keys).size).toBe(keys.length)
  })
  it("requires NZ destination and real arrival evidence rather than shipment creation", () => {
    const tracking = { traceNo: "EB123", traceStatus: 1, destinationTraceInfo: { traceNodes: [{ recordTime: now - 1, description: "Electronic information received" }] } }
    expect(buckyDropReplacementArrivedNz(tracking, "nz", now)).toBe(false)
    tracking.destinationTraceInfo.traceNodes[0].description = "Arrived at Auckland processing centre"
    expect(buckyDropReplacementArrivedNz(tracking, "nz", now)).toBe(true)
    expect(buckyDropReplacementArrivedNz(tracking, "au", now)).toBe(false)
  })
  it("accepts explicit destination arrival from BuckyDrop origin history, excludes future scans", () => {
    const tracking = { traceNo: "EB123", traceStatus: 1, originTraceInfo: { traceNodes: [{ recordTime: now - 1, description: "Arrived at destination country" }] } }
    expect(buckyDropReplacementArrivedNz(tracking, "nz", now)).toBe(true)
    tracking.originTraceInfo.traceNodes[0].recordTime = now + 1
    expect(buckyDropReplacementArrivedNz(tracking, "nz", now)).toBe(false)
  })
})
