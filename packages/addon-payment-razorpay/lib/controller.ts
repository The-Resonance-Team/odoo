// Pure decisions of payment_razorpay's controllers.
// Sources: controllers/main.py:15-84 and controllers/onboarding.py:17-83
// (Odoo 20 @ 67611077d3ee). HTTP requests, redirects, transaction searches and
// writes stay with the caller; these functions decide what happens.
import { HANDLED_WEBHOOK_EVENTS } from './const';

export interface RazorpayReturnData {
  readonly razorpay_order_id?: string;
  readonly razorpay_payment_id?: string;
  readonly razorpay_signature?: string;
}

export type ReturnRedirectPlan =
  | { readonly kind: 'none' }
  | {
      readonly kind: 'verify';
      readonly reference: string;
      readonly receivedSignature: string;
      readonly signatureData: {
        readonly razorpay_order_id: string;
        readonly razorpay_payment_id: string;
      };
      readonly paymentData: { readonly razorpay_payment_id: string };
    };

/**
 * `razorpay_return_from_checkout` (controllers/main.py:20-56): when the three
 * razorpay fields are present, the signature is checked for the transaction
 * found by reference and the payment id is recorded; otherwise the customer
 * cancelled or the payment failed and nothing is processed.
 */
export function returnRedirectPlan(
  data: RazorpayReturnData,
  reference: string,
): ReturnRedirectPlan {
  const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = data;
  if (razorpay_order_id != null && razorpay_payment_id != null && razorpay_signature != null) {
    return {
      kind: 'verify',
      reference,
      receivedSignature: razorpay_signature,
      signatureData: { razorpay_order_id, razorpay_payment_id },
      paymentData: { razorpay_payment_id },
    };
  }
  return { kind: 'none' };
}

export interface WebhookNotification {
  readonly event: string;
  readonly payload?: Readonly<
    Record<string, { readonly entity?: Readonly<Record<string, unknown>> }>
  >;
}

export type WebhookPlan =
  | { readonly kind: 'ignored' }
  | {
      readonly kind: 'verify';
      readonly entityType: 'payment' | 'refund';
      readonly entityData: Readonly<Record<string, unknown>>;
      readonly receivedSignature: string | null;
    };

/**
 * `razorpay_webhook` (controllers/main.py:58-100): only handled events are
 * processed; the entity type is payment unless the event type contains
 * 'payment', and the entity data carries `entity_type`. The signature is the
 * raw request body signed with the webhook secret.
 */
export function webhookPlan(
  notification: WebhookNotification,
  receivedSignature: string | null,
): WebhookPlan {
  if (!HANDLED_WEBHOOK_EVENTS.includes(notification.event)) return { kind: 'ignored' };
  const entityType = notification.event.includes('payment') ? 'payment' : 'refund';
  const entity = notification.payload?.[entityType]?.entity ?? {};
  return {
    kind: 'verify',
    entityType,
    entityData: { ...entity, entity_type: entityType },
    receivedSignature,
  };
}

export interface OAuthTokenResponse {
  readonly razorpay_account_id?: string;
  readonly public_token?: string;
  readonly refresh_token?: string;
  readonly access_token?: string;
  readonly expires_in?: number | string;
}

/**
 * The provider writes after an OAuth authorization (controllers/onboarding.py:
 * 60-77): the API key fields are reset and the OAuth credentials saved; the
 * provider becomes live and published.
 */
export function oauthProviderValues(
  response: OAuthTokenResponse,
  now: Date,
): Record<string, unknown> {
  return {
    razorpay_key_id: null,
    razorpay_key_secret: null,
    razorpay_webhook_secret: null,
    razorpay_account_id: response.razorpay_account_id ?? null,
    razorpay_public_token: response.public_token ?? null,
    razorpay_refresh_token: response.refresh_token ?? null,
    razorpay_access_token: response.access_token ?? null,
    razorpay_access_token_expiry: new Date(now.getTime() + Number(response.expires_in) * 1000),
    is_live: true,
    is_published: true,
  };
}

/** The redirect target after onboarding: /odoo/action-<id>/<provider id>. */
export function providerFormPath(actionId: number, providerId: number): string {
  return `/odoo/action-${actionId}/${Math.trunc(providerId)}`;
}
