import { mkdir, writeFile } from "node:fs/promises"
import path from "node:path"
import { createElement } from "react"
import { render } from "@react-email/render"
import ExchangeEmailTemplate, { EXCHANGE_EMAIL_COPY, type ExchangeEmailStage, type ExchangeEmailProps } from "../emails/ExchangeEmailTemplate"
export default async function preview() {
  const output = path.resolve(process.cwd(), "../../output/exchange-email-previews")
  await mkdir(output, { recursive: true })
  const base: Omit<ExchangeEmailProps, "stage"> = { customerName: "Alex", customerEmail: "preview@example.invalid", orderNumber: "1338", exchangeNumber: "1",
    items: [{ id: "replacement", title: "Birkenstock Boston Soft Footbed Suede – Sand", variantTitle: "EU 41 / Sand", quantity: 1, unitPrice: 150, fulfillmentType: "standard" }],
    addressLines: ["Alex Example", "1 Example Street", "Auckland 1010", "New Zealand"], phone: "021 000 0000" }
  for (const stage of Object.keys(EXCHANGE_EMAIL_COPY) as ExchangeEmailStage[]) {
    const props = { ...base, stage, ...(["shipped", "arrived_nz"].includes(stage) ? { trackingNumber: "EXAMPLE123NZ", trackingUrl: "https://musenz.com/track?number=EXAMPLE123NZ" } : {}) }
    await writeFile(path.join(output, `${stage}.html`), await render(createElement(ExchangeEmailTemplate, props)))
  }
  await writeFile(path.join(output, "index.html"), `<html><body style="margin:0;background:#ddd;font-family:Arial"><nav style="padding:20px">${Object.keys(EXCHANGE_EMAIL_COPY).map(stage => `<a style="margin-right:20px" href="${stage}.html">${stage}</a>`).join("")}</nav><iframe title="Exchange email" src="confirmed.html" style="width:100%;height:1500px;border:0"></iframe></body></html>`)
  console.log(`Rendered four exchange email previews to ${output}. No emails sent.`)
}
