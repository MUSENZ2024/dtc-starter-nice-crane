jest.mock("@medusajs/framework/workflows-sdk", () => ({
  createStep: (_name: string, handler: unknown) => handler,
  StepResponse: class { constructor(public data: unknown) {} },
}))

import { enrollWelcomeFlowStep } from "../../workflows/steps/marketing/enroll-welcome-flow"
import { MARKETING_SOURCES } from "../../modules/marketing/types"
import { WELCOME_FLOW_KEY, WELCOME_FLOW_STEPS } from "../../modules/marketing/welcome-flow"
import { CHRISTMAS_WELCOME_COPY } from "../christmas-welcome-content"
import { renderMarketingWelcomeContent } from "../marketing-welcome-email"

const invoke = enrollWelcomeFlowStep as unknown as (input: { subscriber_id: string }, context: { container: unknown }) => Promise<{ data: any }>
const profile = { id: "sub_test", status: "subscribed", primary_preference: "everything" }
function setup(source: string, overrides: Record<string, unknown> = {}) {
  const service = {
    retrieveMarketingSubscriber: jest.fn().mockResolvedValue({ ...profile, source_latest: source }),
    listMarketingFlows: jest.fn().mockResolvedValue([{ id: "flow_test", version: 1 }]),
    listMarketingOfferIssuances: jest.fn().mockResolvedValue([{ id: "issue_test", code: "TEST-CODE", expires_at: "2026-12-25T00:00:00Z" }]),
    listMarketingEnrollments: jest.fn().mockResolvedValue([]),
    createMarketingEnrollments: jest.fn().mockResolvedValue({ id: "enrollment_test" }),
    listMarketingFlowSteps: jest.fn().mockResolvedValue(WELCOME_FLOW_STEPS.map((step, index) => ({ ...step, id: `step_${index}` }))),
    createMarketingEmailEvents: jest.fn().mockImplementation(async events => events),
    ...overrides,
  }
  return { service, container: { resolve: () => service } }
}
beforeAll(() => { process.env.MARKETING_TOKEN_SECRET = "signup-routing-test-only-secret" })

it.each(MARKETING_SOURCES)("enrols %s into the same five Christmas welcome emails", async source => {
  const { service, container } = setup(source)
  const result = await invoke({ subscriber_id: profile.id }, { container })
  expect(result.data.status).toBe("enrolled")
  expect(service.listMarketingFlows).toHaveBeenCalledWith({ key: WELCOME_FLOW_KEY, status: "active" }, { take: 1 })
  expect(service.createMarketingEnrollments).toHaveBeenCalledWith(expect.objectContaining({ source }))
  const events = service.createMarketingEmailEvents.mock.calls[0][0]
  expect(events.map((e: any) => e.template_key)).toEqual(WELCOME_FLOW_STEPS.map(step => step.template_key))
  expect(events.map((e: any) => e.subject_snapshot)).toEqual(WELCOME_FLOW_STEPS.map(step => CHRISTMAS_WELCOME_COPY[step.template_key as keyof typeof CHRISTMAS_WELCOME_COPY].subject))
})

it("does not restart an existing welcome flow on another signup or preference update", async () => {
  const { service, container } = setup("footer_signup", { listMarketingEnrollments: jest.fn().mockResolvedValue([{ id: "already_enrolled" }]) })
  expect((await invoke({ subscriber_id: profile.id }, { container })).data.status).toBe("already_enrolled")
  expect(service.createMarketingEmailEvents).not.toHaveBeenCalled()
})

it.each(WELCOME_FLOW_STEPS)("renders the Christmas version of $template_key", async step => {
  const content = await renderMarketingWelcomeContent({ templateKey: step.template_key, previewText: step.preview_text, firstName: "Taylor", code: "TEST-CODE", expiresAt: "25 December 2026", preference: "everything", unsubscribeUrl: "https://musenz.com/marketing/unsubscribe?preview=1", shopUrl: "https://musenz.com/store" })
  expect(content.subject).toBe(CHRISTMAS_WELCOME_COPY[step.template_key as keyof typeof CHRISTMAS_WELCOME_COPY].subject)
  expect(content.text).toContain("Taylor")
  if (step.template_key === "welcome_personal_checkin") expect(content.html).toBeUndefined()
  else expect(content.html).toContain("https://musenz.com/email-assets/christmas-2026/")
})

it("cannot fall back to an older generic welcome template", async () => {
  await expect(renderMarketingWelcomeContent({ templateKey: "unknown_legacy_welcome", previewText: "", code: "TEST-CODE", expiresAt: "25 December", preference: "everything", unsubscribeUrl: "https://musenz.com/marketing/unsubscribe?preview=1", shopUrl: "https://musenz.com/store" })).rejects.toThrow("Christmas welcome template is not configured")
})
