import { recoveryCart, currentRecoverySnapshot } from "../../lib/cart-recovery-cart"
import { existingRecoveryOffer } from "../../lib/cart-recovery-offer"
import { createMarketingToken } from "../../lib/marketing-consent"
import { renderRecoveryContent } from "../../lib/abandoned-cart-email"
import { MARKETING_MODULE } from "../../modules/marketing"
import MarketingModuleService from "../../modules/marketing/service"
import { getRecoveryConfiguration } from "../../lib/recovery-configuration"
import { sendTrackedEmail } from "../../lib/send-tracked-email"
import { createStep, StepResponse } from "@medusajs/framework/workflows-sdk";
import { Modules } from "@medusajs/framework/utils";
import { ABANDONED_CART_MODULE } from "../../modules/abandoned-cart";
import AbandonedCartModuleService from "../../modules/abandoned-cart/service";
import {
  renderAbandonedCartEmail,
  type AbandonedCartSequenceNumber,
  type AbandonedCartSnapshot,
} from "../../lib/abandoned-cart-email";

export const sendAbandonedCartEmailEventStep = createStep(
  "send-abandoned-cart-email-event",
  async ({ event_id }: { event_id: string }, { container }) => {
    const service: AbandonedCartModuleService = container.resolve(
      ABANDONED_CART_MODULE,
    );
    const marketing: MarketingModuleService = container.resolve(MARKETING_MODULE)
    const configuration = await getRecoveryConfiguration(marketing)
    if (!configuration.enabled) return new StepResponse({ sent: false, cart_id: "", campaign_id: "", cart_metadata: {} })
    const notificationModule = container.resolve(Modules.NOTIFICATION);
    const query = container.resolve("query");
    const event = await service.retrieveAbandonedCartEmailEvent(event_id);
    const campaign = await service.retrieveAbandonedCartCampaign(
      event.campaign_id,
    );

    if (campaign.status !== "active" || event.status !== "scheduled") {
      if (campaign.status !== "active" && event.status === "scheduled") await service.updateAbandonedCartEmailEvents({ id: event.id, status: "cancelled", cancelled_at: new Date() })
      return new StepResponse({
        sent: false,
        cart_id: event.cart_id,
        campaign_id: campaign.id,
        cart_metadata: {},
      });
    }

    const [profile] = await marketing.listMarketingSubscribers({ email_normalized: campaign.email.trim().toLowerCase() }, { take: 1 })
    if (profile && ["unsubscribed", "suppressed"].includes(profile.status)) {
      await service.updateAbandonedCartEmailEvents({ id: event.id, status: "cancelled", cancelled_at: new Date(), error_message: "known_marketing_suppression" })
      return new StepResponse({ sent: false, cart_id: event.cart_id, campaign_id: campaign.id, cart_metadata: {} })
    }
    if (event.sequence_number > 1) {
      const [previous] = await service.listAbandonedCartEmailEvents({ campaign_id: campaign.id, sequence_number: event.sequence_number - 1 }, { take: 1 })
      if (!previous?.sent_at || previous.status !== "sent") return new StepResponse({ sent: false, cart_id: event.cart_id, campaign_id: campaign.id, cart_metadata: {} })
      const saved = (campaign.snapshot as any)?.recovery_configuration?.steps
      const gapHours = saved ? saved[event.sequence_number - 1].delay_hours - saved[event.sequence_number - 2].delay_hours : event.sequence_number === 2 ? 24 : 48
      const earliest = new Date(new Date(previous.sent_at).getTime() + gapHours * 3600000)
      if (earliest > new Date()) {
        await service.updateAbandonedCartEmailEvents({ id: event.id, scheduled_at: earliest })
        return new StepResponse({ sent: false, cart_id: event.cart_id, campaign_id: campaign.id, cart_metadata: {} })
      }
    }

    const liveCart = await recoveryCart(container, event.cart_id)
    const carts = liveCart ? [liveCart] : [];
    if (!carts[0] || carts[0].completed_at || !carts[0].items?.length || carts[0].email?.trim().toLowerCase() !== campaign.email.trim().toLowerCase()) {
      const now = new Date();
      await service.updateAbandonedCartEmailEvents({
        id: event.id,
        status: "cancelled",
        cancelled_at: now,
      });
      await service.updateAbandonedCartCampaigns({
        id: campaign.id,
        status: "cancelled",
        last_email_status: "cancelled",
      });
      return new StepResponse({
        sent: false,
        cart_id: event.cart_id,
        campaign_id: campaign.id,
        cart_metadata: {},
      });
    }

    const savedSnapshot = campaign.snapshot as AbandonedCartSnapshot
    const v2 = savedSnapshot.recovery_assignment?.version === 2
    let snapshot = savedSnapshot
    if (v2) {
      const threshold = savedSnapshot.recovery_assignment!.timing_minutes
      const earliest = new Date(liveCart.updated_at).getTime() + threshold * 60000
      if (earliest > Date.now()) {
        await service.updateAbandonedCartEmailEvents({ id: event.id, scheduled_at: new Date(earliest) })
        return new StepResponse({ sent: false, cart_id: event.cart_id, campaign_id: campaign.id, cart_metadata: {} })
      }
      const { data: recentOrders } = await query.graph({ entity: "order", fields: ["id"], filters: { email: campaign.email, created_at: { $gte: campaign.abandoned_at } }, pagination: { take: 1 } })
      if (recentOrders.length) {
        await service.updateAbandonedCartCampaigns({ id: campaign.id, status: "cancelled", last_email_status: "cancelled" })
        await service.updateAbandonedCartEmailEvents({ id: event.id, status: "cancelled", cancelled_at: new Date(), error_message: "purchase_since_abandonment" })
        return new StepResponse({ sent: false, cart_id: event.cart_id, campaign_id: campaign.id, cart_metadata: {} })
      }
      snapshot = await currentRecoverySnapshot(container, liveCart, savedSnapshot)
      snapshot.recovery_offer = await existingRecoveryOffer(container, liveCart)
      snapshot.unsubscribe_url = `${(process.env.STOREFRONT_URL || "https://musenz.com").replace(/\/$/, "")}/marketing/unsubscribe?token=${encodeURIComponent(createMarketingToken(profile?.id || `recovery:${event.tracking_token}`))}`
      await service.updateAbandonedCartCampaigns({ id: campaign.id, snapshot })
    }

    await service.updateAbandonedCartEmailEvents({
      id: event.id,
      status: "sending",
      error_message: null,
    });
    await service.updateAbandonedCartCampaigns({
      id: campaign.id,
      last_email_status: "sending",
    });

    try {
      const content = v2
        ? await renderRecoveryContent(snapshot, event.sequence_number as AbandonedCartSequenceNumber, event.tracking_token)
        : { html: await renderAbandonedCartEmail(snapshot, event.sequence_number as AbandonedCartSequenceNumber, event.tracking_token) }
      const notifications = await sendTrackedEmail(container, {
        idempotency_key: `recovery:${event.id}`,
        category: "abandoned_cart", recovery_id: campaign.id, source_event_id: event.id, to: campaign.email,
        from: v2 ? "Melissa | Customer Relations <support@musenz.com>" : process.env.MUSE_EMAIL_FROM || "orders@musenz.com",
        channel: "email",
        content: { subject: event.subject, ...content },
      });
      const now = new Date();
      const notification = Array.isArray(notifications)
        ? notifications[0]
        : notifications;
      await service.updateAbandonedCartEmailEvents({
        id: event.id,
        status: "sent",
        sent_at: now,
        provider_notification_id:
          notification &&
          typeof notification === "object" &&
          "id" in notification
            ? String(notification.id)
            : null,
      });
      await service.updateAbandonedCartCampaigns({
        id: campaign.id,
        last_email_status: "sent",
        first_email_sent_at: campaign.first_email_sent_at || now,
        last_email_sent_at: now,
        ...(v2 ? { snapshot: { ...snapshot, recovery_exposures: { ...snapshot.recovery_exposures, [event.id]: { sequence: event.sequence_number, sent_at: now.toISOString(), eligible_offer: Boolean(snapshot.recovery_offer), offer_value: snapshot.recovery_offer?.amount ?? null, offer_code: snapshot.recovery_offer?.code ?? null } } } } : {}),
      });
      return new StepResponse({
        sent: true,
        cart_id: event.cart_id,
        campaign_id: campaign.id,
        cart_metadata: carts[0].metadata || {},
      });
    } catch (error) {
      const now = new Date();
      const message = error instanceof Error ? error.message : String(error);
      await service.updateAbandonedCartEmailEvents({
        id: event.id,
        status: "failed",
        failed_at: now,
        error_message: message,
      });
      await service.updateAbandonedCartCampaigns({
        id: campaign.id,
        last_email_status: "failed",
      });
      throw error;
    }
  },
);
