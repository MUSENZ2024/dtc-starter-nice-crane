import { createHash } from "crypto"
import { MedusaError } from "@medusajs/framework/utils"

export type BuckyDropOptions = {
  appCode: string
  appSecret: string
  baseUrl: string
}

export type BuckyDropResponse<T = unknown> = {
  success: boolean
  code: number
  info?: string | null
  data?: T
  currentTime?: number | null
}

/** sign = MD5(appCode + rawJsonBody + timestamp + appSecret) — same for webhooks. */
export const buckyDropSign = (
  appCode: string,
  rawBody: string,
  timestamp: string | number,
  appSecret: string
): string =>
  createHash("md5")
    .update(`${appCode}${rawBody}${timestamp}${appSecret}`, "utf8")
    .digest("hex")

export class BuckyDropClient {
  constructor(private readonly options: BuckyDropOptions) {}

  /** Signs and sends a POST. timestamp+sign are regenerated for every call (5 min validity). */
  async post<T = unknown>(
    path: string,
    body: Record<string, unknown>,
    headers: Record<string, string> = {}
  ): Promise<BuckyDropResponse<T>> {
    const rawBody = JSON.stringify(body)
    const timestamp = Date.now()
    const sign = buckyDropSign(
      this.options.appCode,
      rawBody,
      timestamp,
      this.options.appSecret
    )
    const url = `${this.options.baseUrl}${path}?appCode=${encodeURIComponent(
      this.options.appCode
    )}&timestamp=${timestamp}&sign=${sign}`

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...headers },
      body: rawBody,
      signal: AbortSignal.timeout(30_000),
    })
    const text = await res.text()
    let json: BuckyDropResponse<T>
    try {
      json = JSON.parse(text)
    } catch {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `BuckyDrop ${path} returned non-JSON (HTTP ${res.status})`
      )
    }
    return json
  }

  /** Like post() but throws when success is false. */
  async call<T = unknown>(path: string, body: Record<string, unknown>) {
    const json = await this.post<T>(path, body)
    if (!json.success) {
      throw new MedusaError(
        MedusaError.Types.UNEXPECTED_STATE,
        `BuckyDrop ${path} failed: code ${json.code} ${json.info ?? ""}`.trim()
      )
    }
    return json.data as T
  }
}
