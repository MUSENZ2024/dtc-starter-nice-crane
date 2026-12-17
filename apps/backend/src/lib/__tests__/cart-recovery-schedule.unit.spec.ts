jest.mock("@medusajs/framework/workflows-sdk", () => ({ createStep: (_: string, handler: unknown) => handler, StepResponse: class { constructor(public data: any) {} } }))
import { scheduleAbandonedCartCampaignStep } from "../../workflows/steps/schedule-abandoned-cart-campaign"
import { assignRecovery } from "../cart-recovery-policy"
const invoke = scheduleAbandonedCartCampaignStep as unknown as (input: any, context: any) => Promise<any>
it("enrols both timing groups at 30-minute discovery but schedules first sends at their assigned inactivity threshold", async () => {
  jest.useFakeTimers().setSystemTime(new Date("2026-12-18T00:30:00Z"))
  for (const desired of [30,60]) {
    const email = Array.from({ length: 100 }, (_, i) => `${i}@example.invalid`).find(e => assignRecovery(e).timing_minutes === desired)!
    const service = { listEmailFlowControls: jest.fn().mockResolvedValue([]), listAbandonedCartCampaigns: jest.fn().mockResolvedValue([]), createAbandonedCartCampaigns: jest.fn().mockResolvedValue({ id: "c" }), createAbandonedCartEmailEvents: jest.fn() }
    await invoke({ snapshot: { cart_id: "cart_0123456789", email, updated_at: "2026-12-18T00:00:00Z" } }, { container: { resolve: () => service } })
    const events = service.createAbandonedCartEmailEvents.mock.calls[0][0]
    expect(events).toHaveLength(4)
    expect(events[0].scheduled_at.getTime()).toBe(new Date("2026-12-18T00:00:00Z").getTime() + desired * 60000)
    expect(events.map((e: any) => e.scheduled_at.getTime() - events[0].scheduled_at.getTime())).toEqual([0,24,48,72].map(h => h * 3600000))
    expect(events[1].subject).toBe("Re: cart #23456789")
    expect(service.createAbandonedCartCampaigns.mock.calls[0][0].snapshot.recovery_assignment.timing_minutes).toBe(desired)
  }
  jest.useRealTimers()
})
