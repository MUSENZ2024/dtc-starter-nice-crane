export const DUO_TOTAL = 270
export const DUO_PROMOTION_CODES = { Boston: "MUSE-BOSTON-DUO-270", Arizona: "MUSE-ARIZONA-DUO-270" } as const
export type DuoModel = keyof typeof DUO_PROMOTION_CODES

export function duoModelForHandle(handle: string): DuoModel | null {
  if (/-nz-stock|clearance/.test(handle)) return null
  if (handle.startsWith("birkenstock-boston-")) return "Boston"
  if (handle.startsWith("birkenstock-arizona-")) return "Arizona"
  return null
}
