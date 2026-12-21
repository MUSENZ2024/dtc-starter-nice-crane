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

const READ_PATHS = new Set([
  "/api/rest/v2/adapt/adaptation/order/detail",
  "/api/rest/v2/adapt/adaptation/pkg/detail",
  "/api/rest/v2/adapt/adaptation/logistics/query-info",
])
const lanes = new Map<string, Promise<void>>()
const nextRequest = new Map<string, number>()
const quotaPause = new Map<string, number>()
const sleep = (ms: number) => new Promise<void>(resolve => setTimeout(resolve, ms))

export class BuckyDropApiError extends Error {
  constructor(public readonly code: number, public readonly operation: string) {
    super(`BuckyDrop ${operation} failed: code ${code}`)
    this.name = "BuckyDropApiError"
  }
}

// Serialize read requests per account, including concurrent callers in this worker.
// Mutations are never automatically retried.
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
    if (res.status >= 500) throw new BuckyDropApiError(-res.status, path)
    if (res.status === 429) return { success: false, code: 70000015 }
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
    const execute = async () => {
      const attempts = READ_PATHS.has(path) ? 4 : 1
      for (let attempt = 0; attempt < attempts; attempt++) {
        if (READ_PATHS.has(path)) {
          await sleep(Math.max(0, (nextRequest.get(this.options.appCode) ?? 0) - Date.now()))
          nextRequest.set(this.options.appCode, Date.now() + 2000)
        }
        if (READ_PATHS.has(path) && (quotaPause.get(this.options.appCode) ?? 0) > Date.now()) throw new BuckyDropApiError(70000022, path)
        let json: BuckyDropResponse<T>
        try { json = await this.post<T>(path, body) }
        catch (error) {
          const transient = error instanceof TypeError || (error instanceof Error && ["AbortError", "TimeoutError"].includes(error.name)) || (error instanceof BuckyDropApiError && error.code <= -500)
          if (!transient || attempt === attempts - 1) throw error
          await sleep(4000 * 2 ** attempt)
          continue
        }
        if (json.success === true) return json.data as T
        const code = Number(json.code)
        if (code === 70000022 && READ_PATHS.has(path)) quotaPause.set(this.options.appCode, Date.now() + 3600000)
        if (code !== 70000015 || attempt === attempts - 1) throw new BuckyDropApiError(code, path)
        await sleep(4000 * 2 ** attempt)
      }
      throw new Error("BuckyDrop read retries exhausted")
    }
    if (!READ_PATHS.has(path)) return execute()
    const previous = lanes.get(this.options.appCode) ?? Promise.resolve()
    const result = previous.catch(() => {}).then(execute)
    const tail = result.then(() => {}, () => {})
    lanes.set(this.options.appCode, tail)
    try { return await result } finally {
      if (lanes.get(this.options.appCode) === tail) lanes.delete(this.options.appCode)
    }
  }
}
