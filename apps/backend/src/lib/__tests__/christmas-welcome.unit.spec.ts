import { christmasWelcomeContent } from "../christmas-welcome-content"
import { prepareTrackedContent } from "../marketing-tracking"
import { buildPopupReport } from "../popup-report"
const props = { templateKey: "welcome_personal_checkin", previewText: "", firstName: null, code: "TEST1234", expiresAt: "5 Dec 2026, 2pm", preference: "everything", shopUrl: "https://musenz.com/store", unsubscribeUrl: "https://musenz.com/marketing/unsubscribe?token=abc" }
beforeAll(() => {process.env.JWT_SECRET="unit-test-only";process.env.MEDUSA_BACKEND_URL="https://backend.example.com"})
test("Sarah stays text-only through rendering and tracking", () => {
 const rendered=christmasWelcomeContent(props)!
 expect(rendered.subject).toBe("For you, or someone else?");expect(rendered.html).toBeUndefined();expect(rendered.text).toContain("Kia ora there,")
 const content=prepareTrackedContent(rendered,"token-for-test","welcome")
 expect(content.html).toBeUndefined();expect(content.text).not.toContain("kind=open");expect(content.text).not.toContain("<img");expect(content.text).toContain("message_token=")
})
test("designed templates escape merge values and host assets without review values",()=>{
 const content=christmasWelcomeContent({...props,templateKey:"welcome_discovery",firstName:'<img src=x>'})!
 expect(content.html).toContain("&lt;img src=x&gt;");expect(content.html).toContain("https://musenz.com/email-assets/christmas-2026/");expect(content.html).not.toMatch(/AROHA4826|REVIEW_ONLY|{{|\.\.\/assets/);expect(content.html).toContain("products/birkenstock-boston-soft-footbed-suede-taupe\"")
})
test("plain text clicks are signed without adding open pixels",()=>{
 const content=prepareTrackedContent({subject:"test",text:"Shop https://musenz.com/store.\nUnsubscribe https://musenz.com/marketing/unsubscribe?token=abc"},"token-for-test","welcome")
 expect(content.text).toContain("kind=click");expect(content.text).not.toContain("kind=open");expect(content.text).toContain("Unsubscribe https://musenz.com/marketing/unsubscribe?token=abc&message_token=")
})
test("popup report excludes inline sources, separates existing subscribers and deduplicates views",()=>{
 const event={source:"welcome_popup",session_id_hash:"session1",device_type:"mobile",occurred_at:"2026-11-30T01:00:00Z",metadata:{variant:"christmas_2026"}}
 const report=buildPopupReport([{...event,event_type:"popup_viewed"},{...event,event_type:"popup_viewed"},{...event,event_type:"submitted"},{...event,event_type:"succeeded",metadata:{...event.metadata,outcome:"already_subscribed"}},{...event,event_type:"succeeded",session_id_hash:"session2",metadata:{...event.metadata,outcome:"subscribed"}},{...event,event_type:"popup_viewed",source:"footer_signup"}])
 expect(report.views).toBe(1);expect(report.new_signups).toBe(1);expect(report.existing_subscribers).toBe(1);expect(report.submissions).toBe(1);expect(report.variants[0].variant).toBe("christmas_2026")
})
