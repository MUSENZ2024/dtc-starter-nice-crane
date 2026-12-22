// Temporary merchandising draft. Set to false to restore the retained content.
export const BIRKENSTOCK_DRAFTED = true

export const isDraftedBrandContent = (...values: (string | null | undefined)[]) =>
  BIRKENSTOCK_DRAFTED && values.some((value) =>
    Boolean(value && /birkenstock|\bbirks?\b/i.test(value))
  )
