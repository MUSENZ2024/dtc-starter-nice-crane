import { createDashboardGrant, verifyDashboardGrant } from "../dashboard-access"

beforeAll(() => { process.env.JWT_SECRET = "dashboard-unit-test-secret" })
afterEach(() => { jest.restoreAllMocks() })
test("accepts a valid grant only for its dashboard", () => {
  const token = createDashboardGrant("analytics", "user_test")
  expect(verifyDashboardGrant(token, "analytics")).toBe(true)
  expect(verifyDashboardGrant(token, "marketing")).toBe(false)
})
test("rejects modified, malformed and expired grants", () => {
  const now = Date.now()
  const clock = jest.spyOn(Date, "now").mockReturnValue(now)
  const token = createDashboardGrant("marketing", "user_test")
  expect(verifyDashboardGrant("modified" + token, "marketing")).toBe(false)
  expect(verifyDashboardGrant(token + ".extra", "marketing")).toBe(false)
  expect(verifyDashboardGrant(null, "marketing")).toBe(false)
  clock.mockReturnValue(now + 60_001)
  expect(verifyDashboardGrant(token, "marketing")).toBe(false)
})
test("rotating the signing secret invalidates outstanding handoffs", () => {
  const original = process.env.JWT_SECRET
  const token = createDashboardGrant("analytics", "user_test")
  process.env.JWT_SECRET = "rotated-test-secret"
  expect(verifyDashboardGrant(token, "analytics")).toBe(false)
  process.env.JWT_SECRET = original
})
