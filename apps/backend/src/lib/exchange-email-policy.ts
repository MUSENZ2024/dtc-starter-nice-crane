import { hasPhysicalCarrierScan, type BuckyTracking } from "./buckydrop-tracking-policy"
export const EXCHANGE_PREPARING_DELAY_MS = 24 * 60 * 60 * 1000
export const exchangeEmailKey = (exchangeId: string, stage: string, packageCode?: string) =>
  `muse-exchange:${exchangeId}:${stage}${packageCode ? `:${packageCode}` : ""}`
export function exchangePreparingDue(confirmedAt: string | Date, now = Date.now()) {
  return Number.isFinite(new Date(confirmedAt).getTime()) && now >= new Date(confirmedAt).getTime() + EXCHANGE_PREPARING_DELAY_MS
}
export function buckyDropReplacementArrivedNz(tracking: BuckyTracking, countryCode: string, now = Date.now()): boolean {
  if (countryCode.toLowerCase() !== "nz" || !tracking.traceNo?.trim()) return false
  // A physical destination-carrier scan is arrival evidence for an NZ-addressed parcel.
  if (hasPhysicalCarrierScan({ ...tracking, originTraceInfo: null }, now)) return true
  return (tracking.originTraceInfo?.traceNodes ?? []).some(node => {
    const time = Number(node.recordTime), description = node.description ?? ""
    return time > 0 && time <= now && !/information|electronic|pre.?advi|awaiting|waiting|not yet/i.test(description) &&
      /arriv(?:ed|al)[^.;]*(?:new zealand|\bNZ\b|destination country|destination airport)|到达寄达地|到达目的国/i.test(description)
  })
}
