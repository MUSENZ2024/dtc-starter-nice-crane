import { MedusaError, MedusaService } from "@medusajs/framework/utils"
import BuckyDropExchangeEmailFlow from "./models/exchange-email-flow"
import BuckyDropExchangeEmailDelivery from "./models/exchange-email-delivery"
import BuckyDropVariantMap from "./models/variant-map"
import BuckyDropShopOrder from "./models/shop-order"
import { BuckyDropClient, type BuckyDropOptions } from "./client"

export type BuckyDropModuleOptions = Partial<BuckyDropOptions>

class BuckyDropModuleService extends MedusaService({
  BuckyDropExchangeEmailFlow,
  BuckyDropExchangeEmailDelivery,
  BuckyDropVariantMap,
  BuckyDropShopOrder,
}) {
  readonly client: BuckyDropClient
  readonly credentials: BuckyDropOptions

  constructor(container: Record<string, unknown>, options: BuckyDropModuleOptions = {}) {
    super(container, options)
    const appCode = options.appCode ?? process.env.BUCKYDROP_APP_CODE
    const appSecret = options.appSecret ?? process.env.BUCKYDROP_APP_SECRET
    const baseUrl = options.baseUrl ?? process.env.BUCKYDROP_BASE_URL
    // Don't crash the whole backend when BuckyDrop isn't configured; calls fail via assertConfigured().
    this.credentials =
      appCode && appSecret && baseUrl
        ? { appCode, appSecret, baseUrl }
        : { appCode: "", appSecret: "", baseUrl: "" }
    this.client = new BuckyDropClient(this.credentials)
  }

  assertConfigured() {
    if (!this.credentials.appCode) {
      throw new MedusaError(
        MedusaError.Types.INVALID_DATA,
        "BuckyDrop is not configured: set BUCKYDROP_APP_CODE, BUCKYDROP_APP_SECRET, BUCKYDROP_BASE_URL"
      )
    }
  }

  async createShopOrder(payload: Record<string, unknown>) {
    this.assertConfigured()
    return this.client.post<{ shopOrderNo?: string }>(
      "/api/rest/v2/adapt/adaptation/order/shop-order/create",
      payload
    )
  }

  async queryOrder(ref: { partnerOrderNo?: string; shopOrderNo?: string }) {
    this.assertConfigured()
    return this.client.post("/api/rest/v2/adapt/adaptation/order/detail", ref)
  }

  async cancelShopOrder(ref: { partnerOrderNo?: string; shopOrderNo?: string }) {
    this.assertConfigured()
    return this.client.post("/api/rest/v2/adapt/adaptation/order/shop-order/cancel", ref)
  }
}

export default BuckyDropModuleService
