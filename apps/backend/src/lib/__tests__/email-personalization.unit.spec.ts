import { personalizeEmail } from "../email-personalization"
import { PostStoreMarketingSubscribeSchema } from "../../api/store/marketing/validators"
describe("recipient first names", () => {
  it("escapes HTML while keeping text and subject readable", () => {
    expect(personalizeEmail({ subject: "For {{first_name}}", html: "<p>Kia ora there,</p>", text: "Hi {{ first_name }}," }, "A&B")).toEqual({subject:"For A&B",html:"<p>Kia ora A&amp;B,</p>",text:"Hi A&B,"})
  })
  it("keeps existing named greetings and Sarah's email plain text", () => {
    expect(personalizeEmail({subject:"Hello",text:"Kia ora Sarah,"},"Aroha")).toEqual({subject:"Hello",text:"Kia ora Sarah,"})
    expect(personalizeEmail({subject:"Hello",text:"Kia ora there,"},"Aroha")).toEqual({subject:"Hello",text:"Kia ora Aroha,"})
  })
  it("maps transactional greetings rendered by React Email", () => {
    expect(personalizeEmail({subject:"Order update",html:"<p>Thanks <!-- -->there<!-- -->, your order is ready.</p>"},"Māia").html).toBe("<p>Thanks Māia, your order is ready.</p>")
    expect(personalizeEmail({subject:"Order update",text:"Thanks there — your order has shipped."},"Māia").text).toBe("Thanks Māia — your order has shipped.")
  })
  it("uses a readable fallback and supports future campaign merge fields", () => {
    expect(personalizeEmail({subject:"Hello {{first_name}}",text:"Kia ora {{firstName}},"})).toEqual({subject:"Hello there",text:"Kia ora there,"})
  })
  it("accepts and trims names without requiring them from older signup forms", () => {
    const input={email:"test@example.com",source:"welcome_popup",consent_version:"2026-07-21-v1"}
    expect(PostStoreMarketingSubscribeSchema.parse({...input,first_name:"  Māia  "}).first_name).toBe("Māia")
    expect(PostStoreMarketingSubscribeSchema.parse(input).first_name).toBeUndefined()
    expect(PostStoreMarketingSubscribeSchema.safeParse({...input,first_name:"  "}).success).toBe(false)
  })
})
