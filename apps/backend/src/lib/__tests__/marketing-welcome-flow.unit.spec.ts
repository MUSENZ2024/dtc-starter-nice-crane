import { discoverySubject, WELCOME_FLOW_STEPS } from "../../modules/marketing/welcome-flow"

describe("first-time welcome flow", () => {
  it("uses the exact five scheduled offsets", () => {
    expect(WELCOME_FLOW_STEPS.map((step) => step.delay_minutes)).toEqual([0, 1320, 2880, 4320, 6480])
  })

  it.each([
    ["footwear", "Have a look at these four for summer"],
    ["outerwear", "Have a look at these four for summer"],
    ["restocks", "Have a look at these four for summer"],
    ["everything", "Have a look at these four for summer"],
  ])("selects the %s discovery subject", (preference, subject) => expect(discoverySubject(preference)).toBe(subject))

})
