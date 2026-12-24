import { SubmitExchangeSchema } from "./admin/buckydrop/orders/[id]/exchanges/[exchange_id]/submit/route"
import { PostStoreDuoSchema } from "./store/carts/[id]/duo/route"
import { allowFields, configureStoreSearch, defineMiddlewares, validateAndTransformBody, validateAndTransformQuery } from "@medusajs/framework/http"
import { PostStoreReviewSchema } from "./store/reviews/route"
import { PostAdminReviewStatusSchema } from "./admin/reviews/[id]/status/route"
import { PostStoreCustomerEmailSchema } from "./store/customers/me/email/route"
import { PostAdminOrderEmailUpdateSchema } from "./admin/orders/[id]/email-updates/route"
import { PostAdminLegacyOrderSchema } from "./admin/legacy-orders/route"
import { PostStoreAbandonedCartClickSchema } from "./store/abandoned-carts/click/route"
import { GetAdminAbandonedCartsSchema } from "./admin/abandoned-carts/route"
import {
  PostStoreMarketingPreferencesSchema,
  PostStoreMarketingEventSchema,
  PostStoreMarketingSubscribeSchema,
  PostStoreMarketingUnsubscribeSchema,
} from "./store/marketing/validators"
import { ManageCampaignSchema, SaveCampaignSchema, ScheduleCampaignSchema, TestCampaignSchema, UpdateMarketingControlSchema } from "./admin/marketing/campaigns/validators"
import { EstimateSegmentSchema, SaveSegmentSchema } from "./admin/marketing/segments/validators"
import {
  PostAdminAttachTrackingSchema,
  PostAdminCreateTrackedShipmentSchema,
} from "./admin/orders/tracking-validators"
import { ImportMarketingSubscribersSchema } from "./admin/marketing/subscribers/validators"
import { PostStoreTrackingLookupSchema } from "./store/tracking/validators"
import { PostStoreItemRequestSchema } from "./store/item-requests/route"
import { PostAdminItemRequestSchema } from "./admin/item-requests/[id]/route"
import multer from "multer"
import { compactProductCards } from "./middleware/compact-product-cards"

const itemRequestUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter: (_request, file, callback) => {
    callback(null, ["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
  },
})

export default defineMiddlewares({
  // These public Store API fields are used by the existing storefront but are
  // outside Medusa's core allowlists. Keep each grant limited to its route.
  routes: [
    { matcher: "/admin/buckydrop/orders/:id/exchanges/:exchange_id/submit", method: "POST", middlewares: [validateAndTransformBody(SubmitExchangeSchema)] },
    {
      // BuckyDrop signs the exact raw JSON body; keep it for signature verification.
      matcher: "/webhooks/buckydrop",
      method: ["POST"],
      bodyParser: { preserveRawBody: true },
    },
    { matcher: "/store/carts/:id/duo", method: "POST", middlewares: [validateAndTransformBody(PostStoreDuoSchema)] },
    {
      matcher: "/store/search",
      middlewares: [configureStoreSearch({ allowed_indexes: { product: true } })],
    },
    { matcher: "/store/products", method: "GET", middlewares: [allowFields("variants.metadata"), compactProductCards] },
    { matcher: "/store/product-categories", middlewares: [allowFields("products.id", "products.status")] },
    { matcher: "/store/orders", middlewares: [allowFields("fulfillments.labels")] },
    { matcher: "/store/orders/:id", middlewares: [allowFields("fulfillments.labels")] },
    { matcher: "/store/item-requests", method: ["POST"], middlewares: [itemRequestUpload.single("image"), validateAndTransformBody(PostStoreItemRequestSchema)] },
    { matcher: "/admin/item-requests/:id", method: ["POST"], middlewares: [validateAndTransformBody(PostAdminItemRequestSchema)] },
    { matcher: "/store/tracking", method: ["POST"], middlewares: [validateAndTransformBody(PostStoreTrackingLookupSchema)] },
    { matcher: "/admin/marketing/campaigns", method: ["POST"], middlewares: [validateAndTransformBody(SaveCampaignSchema)] },
    { matcher: "/admin/marketing/campaigns/:id", method: ["POST"], middlewares: [validateAndTransformBody(SaveCampaignSchema)] },
    { matcher: "/admin/marketing/campaigns/:id/schedule", method: ["POST"], middlewares: [validateAndTransformBody(ScheduleCampaignSchema)] },
    { matcher: "/admin/marketing/campaigns/:id/test-send", method: ["POST"], middlewares: [validateAndTransformBody(TestCampaignSchema)] },
    { matcher: "/admin/marketing/campaigns/:id/manage", method: ["POST"], middlewares: [validateAndTransformBody(ManageCampaignSchema)] },
    { matcher: "/admin/marketing/control", method: ["POST"], middlewares: [validateAndTransformBody(UpdateMarketingControlSchema)] },
    { matcher: "/admin/marketing/segments", method: ["POST"], middlewares: [validateAndTransformBody(SaveSegmentSchema)] },
    { matcher: "/admin/marketing/segments/estimate", method: ["POST"], middlewares: [validateAndTransformBody(EstimateSegmentSchema)] },
    { matcher: "/admin/marketing/subscribers", method: ["POST"], middlewares: [validateAndTransformBody(ImportMarketingSubscribersSchema)] },
    {
      matcher: "/store/marketing/events",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreMarketingEventSchema)],
    },
    {
      matcher: "/store/marketing/subscribe",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreMarketingSubscribeSchema)],
    },
    {
      matcher: "/store/marketing/unsubscribe",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreMarketingUnsubscribeSchema)],
    },
    {
      matcher: "/store/marketing/preferences/:token",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreMarketingPreferencesSchema)],
    },
    {
      matcher: "/admin/abandoned-carts",
      method: ["GET"],
      middlewares: [validateAndTransformQuery(GetAdminAbandonedCartsSchema, {})],
    },
    { matcher: "/store/abandoned-carts/resume", method: ["POST"], middlewares: [validateAndTransformBody(PostStoreAbandonedCartClickSchema)] },
    {
      matcher: "/store/abandoned-carts/click",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreAbandonedCartClickSchema)],
    },
    {
      matcher: "/store/reviews",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreReviewSchema)],
    },
    {
      matcher: "/admin/reviews/:id/status",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminReviewStatusSchema)],
    },
    {
      matcher: "/admin/orders/:id/email-updates",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminOrderEmailUpdateSchema)],
    },
    {
      matcher: "/admin/orders/:id/fulfillments/:fulfillment_id/shipments",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminCreateTrackedShipmentSchema)],
    },
    {
      matcher: "/admin/orders/:id/fulfillments/:fulfillment_id/tracking",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminAttachTrackingSchema)],
    },
    {
      matcher: "/admin/legacy-orders",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostAdminLegacyOrderSchema)],
    },
    {
      matcher: "/store/customers/me/email",
      method: ["POST"],
      middlewares: [validateAndTransformBody(PostStoreCustomerEmailSchema)],
    },
  ],
})
