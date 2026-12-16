import { getLocaleHeader } from "@lib/util/get-locale-header"
import Medusa, { FetchArgs, FetchInput } from "@medusajs/js-sdk"

// Defaults to standard port for Medusa server
let MEDUSA_BACKEND_URL = "http://localhost:9000"
const MEDUSA_FETCH_TIMEOUT_MS = Number(
  process.env.MEDUSA_FETCH_TIMEOUT_MS ?? 15000,
)

if (process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL) {
  MEDUSA_BACKEND_URL = process.env.NEXT_PUBLIC_MEDUSA_BACKEND_URL
}

const sdkOptions = {
  baseUrl: MEDUSA_BACKEND_URL,
  debug: process.env.NODE_ENV === "development",
  publishableKey: process.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY,
}

export const sdk = new Medusa(sdkOptions)
// Public NZ catalogue reads must not inspect shopper cookies or JWTs.
export const publicSdk = new Medusa(sdkOptions)

function configureFetch(client: Medusa, personalized: boolean) {
  const originalFetch = client.client.fetch.bind(client.client)

  client.client.fetch = async <T>(
    input: FetchInput,
    init?: FetchArgs,
  ): Promise<T> => {
    const controller = new AbortController()
    const timeout = setTimeout(
      () => controller.abort(),
      MEDUSA_FETCH_TIMEOUT_MS,
    )
    const headers = init?.headers ?? {}
    let localeHeader: Record<string, string | null> | undefined
    try {
      localeHeader = personalized
        ? await getLocaleHeader()
        : { "x-medusa-locale": "en-NZ" }
      headers["x-medusa-locale"] ??= localeHeader["x-medusa-locale"]
    } catch {}

    const newHeaders = {
      ...localeHeader,
      ...headers,
    }
    init = {
      ...init,
      headers: newHeaders,
      signal: controller.signal,
    }

    try {
      return await originalFetch(input, init)
    } finally {
      clearTimeout(timeout)
    }
  }
}

configureFetch(sdk, true)
configureFetch(publicSdk, false)
