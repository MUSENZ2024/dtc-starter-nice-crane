import { CartRecoveryV2Template } from "../emails/CartRecoveryV2Template"
import { cartReference, type RecoveryAssignment } from "./cart-recovery-policy"
import type { RecoveryOffer } from "./cart-recovery-offer"
import { pretty, render } from "@react-email/render";
import {
  AbandonedCartTemplate,
  type AbandonedCartEmailItem,
  type AbandonedCartTemplateProps,
} from "../emails/AbandonedCartTemplate";
import { AbandonedCartPersonalTemplate } from "../emails/AbandonedCartPersonalTemplate";
import { AbandonedCartUrgencyTemplate } from "../emails/AbandonedCartUrgencyTemplate";

export const ABANDONED_CART_EMAILS = {
  1: {
    templateKey: "visual_reminder",
    subject: "MUSE: Your order is ready to ship 📦",
  },
  2: {
    templateKey: "personal_follow_up",
    subject: "Did you need help with your MUSE order?",
  },
  4: { templateKey: "urgency_reminder", subject: "Should we keep this open?" },
  3: {
    templateKey: "urgency_reminder",
    subject: "Your MUSE cart won’t stay available",
  },
} as const;

export type AbandonedCartSequenceNumber = keyof typeof ABANDONED_CART_EMAILS;

export type AbandonedCartSnapshot = {
  recovery_assignment?: RecoveryAssignment;
  recovery_offer?: RecoveryOffer | null;
  recovery_exposures?: Record<string, { sequence: number; sent_at: string; eligible_offer: boolean; offer_value: number | null; offer_code: string | null }>;
  unsubscribe_url?: string;
  cart_id: string;
  email: string;
  customer_id?: string | null;
  customer_name: string;
  segment: "first_time" | "returning";
  checkout_stage: "cart" | "checkout";
  currency_code: string;
  total: number;
  item_count: number;
  free_shipping_qualified: boolean;
  free_shipping_remaining: number;
  created_at?: string | null;
  updated_at: string;
  shipping_address?: Record<string, unknown> | null;
  billing_address?: Record<string, unknown> | null;
  shipping_methods?: unknown[] | null;
  payment_collection?: Record<string, unknown> | null;
  items: AbandonedCartEmailItem[];
};

export function buildAbandonedCartRecoveryUrl(
  cartId: string,
  trackingToken: string,
) {
  const storefrontUrl = (
    process.env.STOREFRONT_URL || "https://musenz.com"
  ).replace(/\/$/, "");
  return `${storefrontUrl}/nz/cart/recover/${encodeURIComponent(cartId)}?ac=${encodeURIComponent(trackingToken)}`;
}

export async function renderAbandonedCartEmail(
  snapshot: AbandonedCartSnapshot,
  sequenceNumber: AbandonedCartSequenceNumber,
  trackingToken: string,
) {
  if (snapshot.recovery_assignment?.version === 2) {
    const content = await renderRecoveryContent(snapshot, sequenceNumber, trackingToken)
    return content.html || content.text
  }
  const props: AbandonedCartTemplateProps = {
    customerName: snapshot.customer_name || "there",
    currencyCode: snapshot.currency_code || "nzd",
    items: snapshot.items,
    recoveryUrl: buildAbandonedCartRecoveryUrl(snapshot.cart_id, trackingToken),
    segment: snapshot.segment,
    freeShippingQualified: snapshot.free_shipping_qualified,
    freeShippingRemaining: snapshot.free_shipping_remaining,
  };
  const template =
    sequenceNumber === 1 ? (
      <AbandonedCartTemplate {...props} />
    ) : sequenceNumber === 2 ? (
      <AbandonedCartPersonalTemplate {...props} />
    ) : (
      <AbandonedCartUrgencyTemplate {...props} />
    );

  return pretty(await render(template));
}

export async function renderRecoveryContent(snapshot: AbandonedCartSnapshot, sequence: AbandonedCartSequenceNumber, token: string): Promise<{ text: string; html?: string }> {
  const recoveryUrl = buildAbandonedCartRecoveryUrl(snapshot.cart_id, token)
  const unsubscribeUrl = snapshot.unsubscribe_url
  if (!unsubscribeUrl) throw new Error("Recovery unsubscribe URL is required")
  const firstName = snapshot.customer_name === "Guest customer" ? "there" : snapshot.customer_name.trim().split(/\s+/)[0] || "there"
  if (sequence === 2) {
    const item = snapshot.items.find(i => !/^shipping protection$/i.test(i.title))
    const code = snapshot.recovery_offer?.code
    const text = `Hey ${firstName},\n\nMelissa here, Customer Relations at MUSE. Saw your ${item?.title || "selection"} is still sitting in your cart.\n\nNot sure if it's right for you? Just hit reply.\n\nFinish my order →\n${recoveryUrl}\n\n— Melissa | Customer Relations\n${code ? `\nP.S. Your ${code} code still works.\n` : ""}\nMUSE NZ · Auckland, New Zealand\nUnsubscribe: ${unsubscribeUrl}\n`
    const escape = (value: string) => value.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;").replaceAll('"', "&quot;")
    const paragraphs = [
      `Hey ${escape(firstName)},`,
      `Melissa here, Customer Relations at MUSE. Saw your ${escape(item?.title || "selection")} is still sitting in your cart.`,
      "Not sure if it's right for you? Just hit reply.",
      `<a href="${escape(recoveryUrl)}">Finish my order →</a>`,
      "— Melissa | Customer Relations",
      ...(code ? [`P.S. Your ${escape(code)} code still works.`] : []),
      `MUSE NZ · Auckland, New Zealand<br><a href="${escape(unsubscribeUrl)}">Unsubscribe</a>`,
    ]
    return { text, html: `<!doctype html><html lang="en-NZ"><head><meta name="viewport" content="width=device-width, initial-scale=1"></head><body style="margin:0;padding:20px;color:#222;background:#fff;font-family:Arial,Helvetica,sans-serif;font-size:16px;line-height:1.5">${paragraphs.map(p => `<p style="margin:0 0 24px">${p}</p>`).join("")}</body></html>` }
  }
  const element = <CartRecoveryV2Template snapshot={snapshot} sequence={sequence} recoveryUrl={recoveryUrl} unsubscribeUrl={unsubscribeUrl} />
  return { html: await pretty(await render(element)), text: await render(element, { plainText: true }) }
}
export function recoverySubject(sequence: number, cartId: string) {
  return ["", "Your order is ready to ship", `Re: cart #${cartReference(cartId)}`, "Order status: incomplete", "Should we keep this open?"][sequence]
}
