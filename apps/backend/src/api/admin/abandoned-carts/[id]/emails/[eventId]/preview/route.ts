import { createMarketingToken } from "../../../../../../../lib/marketing-consent"
import { MARKETING_MODULE } from "../../../../../../../modules/marketing"
import type MarketingModuleService from "../../../../../../../modules/marketing/service"
import {
  AuthenticatedMedusaRequest,
  MedusaResponse,
} from "@medusajs/framework/http";
import { MedusaError } from "@medusajs/framework/utils";
import { ABANDONED_CART_MODULE } from "../../../../../../../modules/abandoned-cart";
import AbandonedCartModuleService from "../../../../../../../modules/abandoned-cart/service";
import {
  renderAbandonedCartEmail,
  type AbandonedCartSequenceNumber,
  type AbandonedCartSnapshot,
} from "../../../../../../../lib/abandoned-cart-email";

export async function GET(
  req: AuthenticatedMedusaRequest,
  res: MedusaResponse,
) {
  const service: AbandonedCartModuleService = req.scope.resolve(
    ABANDONED_CART_MODULE,
  );
  const event = await service
    .retrieveAbandonedCartEmailEvent(req.params.eventId)
    .catch(() => null);
  const campaign = await service
    .retrieveAbandonedCartCampaign(req.params.id)
    .catch(() => null);
  if (!event || !campaign || event.campaign_id !== campaign.id) {
    throw new MedusaError(
      MedusaError.Types.NOT_FOUND,
      "Email preview was not found.",
    );
  }
  const snapshot = { ...(campaign.snapshot as AbandonedCartSnapshot) }
  if (snapshot.recovery_assignment?.version === 2 && !snapshot.unsubscribe_url) {
    const marketing: MarketingModuleService = req.scope.resolve(MARKETING_MODULE)
    const [profile] = await marketing.listMarketingSubscribers({ email_normalized: campaign.email.trim().toLowerCase() }, { take: 1 })
    snapshot.unsubscribe_url = `${process.env.STOREFRONT_URL || "https://musenz.com"}/marketing/unsubscribe?token=${encodeURIComponent(createMarketingToken(profile?.id || `recovery:${event.tracking_token}`))}`
  }
  const html = await renderAbandonedCartEmail(
    snapshot,
    event.sequence_number as AbandonedCartSequenceNumber,
    event.tracking_token,
  );
  const plain = (campaign.snapshot as AbandonedCartSnapshot).recovery_assignment?.version === 2 && event.sequence_number === 2
  const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;")
  res.json({
    text: plain ? html : null,
    mime_type: plain ? "text/plain" : "text/html",
    html: plain ? `<html><body><pre style="white-space:pre-wrap;font:16px/24px Arial">${escape(html)}</pre></body></html>` : html,
    subject: event.subject,
    sequence_number: event.sequence_number,
    status: event.status,
  });
}
