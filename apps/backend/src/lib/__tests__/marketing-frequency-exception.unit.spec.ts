import { materializeAudience, WRAPPED_FREQUENCY_EXCEPTION } from "../marketing-segments"

describe("temporary Wrapped frequency exception", () => {
  const subscribers = [
    { id: "active", status: "subscribed", email_normalized: "active@example.com" },
    { id: "suppressed", status: "suppressed", email_normalized: "suppressed@example.com" },
    { id: "unsubscribed", status: "unsubscribed", email_normalized: "unsubscribed@example.com" },
    { id: "outside", status: "subscribed", email_normalized: "outside@example.com" },
  ]
  const input = {
    subscribers,
    matchedIds: new Set(["active", "suppressed", "unsubscribed"]),
    recentlySentIds: new Set(subscribers.map(s => s.id)),
    campaignId: WRAPPED_FREQUENCY_EXCEPTION.campaignId,
  }
  afterEach(() => jest.restoreAllMocks())
  test("only waives recent-send exclusions for Wrapped before expiry", () => {
    jest.spyOn(Date, "now").mockReturnValue(WRAPPED_FREQUENCY_EXCEPTION.expiresAt - 1)
    const rows = materializeAudience(input)
    expect(rows.map(r => r.exclusion_reason)).toEqual([null, "suppressed", "unsubscribed", "segment_mismatch"])
    expect(materializeAudience({ ...input, campaignId: "another-campaign" })[0].exclusion_reason).toBe("frequency_cap")
  })
  test("automatically restores the cap at expiry", () => {
    jest.spyOn(Date, "now").mockReturnValue(WRAPPED_FREQUENCY_EXCEPTION.expiresAt)
    expect(materializeAudience(input)[0].exclusion_reason).toBe("frequency_cap")
  })
})
