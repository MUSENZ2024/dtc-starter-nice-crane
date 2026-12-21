import type { ExecArgs } from "@medusajs/framework/types"
import reconcileBuckyDropTracking from "../scripts/reconcile-buckydrop-tracking"
// This Cloud environment executes data migrations, not package predeploy hooks.
// Shipment notices remain pending until the new worker has registered its subscriber.
export default async function reconcileTracking(args: ExecArgs) {
  await reconcileBuckyDropTracking(args)
}
