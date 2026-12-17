import type MarketingModuleService from "../modules/marketing/service"
import { RECOVERY_STEPS } from "./cart-recovery-policy"
export const DEFAULT_RECOVERY_CONFIGURATION = { enabled: true, version: 2, inactivity_minutes: 30, experiments: { timing_minutes: [30, 60], offer_framing: ["mystery", "explicit"] }, steps: RECOVERY_STEPS }
export async function getRecoveryConfiguration(service: MarketingModuleService) {
  const [row] = await service.listEmailFlowControls({ key: "abandoned_cart" }, { take: 1 })
  const saved = (row?.configuration || {}) as Record<string, any>
  return { ...DEFAULT_RECOVERY_CONFIGURATION, ...saved, inactivity_minutes: 30, enabled: row ? row.enabled : true, steps: Array.isArray(saved.steps) && saved.steps.length === 4 ? saved.steps : RECOVERY_STEPS }
}
