import type { ExecArgs } from "@medusajs/framework/types"
import setupSalomonSupplierMapping from "../scripts/setup-salomon-supplier-mapping"

// Cloud runs Medusa data migrations during deployment. The package predeploy
// hook alone is not invoked by this environment's rollout configuration.
export default async function (args: ExecArgs) {
  await setupSalomonSupplierMapping(args)
}
