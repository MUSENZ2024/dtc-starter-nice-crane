import type { ExecArgs } from "@medusajs/framework/types"
import mapNuptseColours from "./map-buckydrop-nuptse-jacket-colours"

// MUSE sizes are one size UP from the Asia supplier size (MUSE XS = supplier S).
// map-buckydrop-nuptse-jacket-colours.ts already ran once with the old 1:1 sizes
// (Medusa runs each migration script once, by file name), so this new file re-runs
// its upserting logic, which now applies MUSE_TO_SUPPLIER_SIZE, to correct the
// existing buckydrop_variant_map rows in place.
export default async function (args: ExecArgs) {
  await mapNuptseColours(args)
}
