// Pure port of payment_paypal/controllers/main.py decisions (Odoo 20 @
// 67611077d3ee). HTTP routing, record searches and writes stay with the caller.
import {
  CAPTURE_WEBHOOK_EVENTS,
  CHECKOUT_WEBHOOK_EVENTS,
  MERCHANT_WEBHOOK_EVENTS,
  VAULT_WEBHOOK_EVENTS,
} from './const';
import {
  formatVaultPaymentSource,
  normalizePaymentData,
  type PaypalPaymentData,
  type PaypalVaultData,
} from './data';

export type PaypalWebhookHandler = 'checkout' | 'capture' | 'vault' | 'merchant';

/** `paypal_webhook` dispatch (controllers/main.py:...). */
export function getWebhookHandler(
  eventType: string | null | undefined,
): PaypalWebhookHandler | null {
  if (!eventType) return null;
  if (CHECKOUT_WEBHOOK_EVENTS.includes(eventType)) return 'checkout';
  if (CAPTURE_WEBHOOK_EVENTS.includes(eventType)) return 'capture';
  if (VAULT_WEBHOOK_EVENTS.includes(eventType)) return 'vault';
  if (MERCHANT_WEBHOOK_EVENTS.includes(eventType)) return 'merchant';
  return null;
}

export interface PaypalCheckoutNotificationInput {
  readonly eventType: string | null;
  readonly resource: PaypalPaymentData;
}

/**
 * `_handle_checkout_notification` normalization: a declined order gets the
 * DECLINED status and the first most-recent error as state message.
 */
export function getCheckoutNotificationUpdates(
  input: PaypalCheckoutNotificationInput,
): Record<string, unknown> {
  const normalized = normalizePaymentData(input.resource);
  if (input.eventType !== 'CHECKOUT.ORDER.DECLINED') return normalized;
  const errors = normalized.most_recent_errors;
  const updates: Record<string, unknown> = { ...normalized, status: 'DECLINED' };
  if (Array.isArray(errors) && errors.length > 0) {
    const first = errors[0] as { readonly description?: string | null };
    updates.state_message = first.description ?? null;
  }
  return updates;
}

/** `_handle_capture_notification`: the order id the capture belongs to. */
export function getCaptureNotificationReference(resource: PaypalPaymentData): string | null {
  return resource.supplementary_data?.related_ids?.order_id ?? null;
}

/** `_handle_capture_notification` normalized values recorded on the transaction. */
export function getCaptureNotificationData(
  resource: PaypalPaymentData,
  reference: string,
): Record<string, unknown> {
  return {
    reference_id: reference,
    id: resource.id ?? null,
    status: resource.status ?? null,
    amount: resource.amount ?? null,
  };
}

/** `_handle_merchant_notification`: the merchant account the provider is found by. */
export function getMerchantNotificationMerchantId(data: PaypalPaymentData): string | null {
  return data.resource?.merchant_id ?? null;
}

/** `_handle_vault_notification`: the order id the token is correlated through. */
export function getVaultNotificationOrderId(data: PaypalPaymentData): string | null {
  return data.resource?.metadata?.order_id ?? null;
}

export interface PaypalWebhookSignaturePayload {
  readonly transmission_id: string | null;
  readonly transmission_time: string | null;
  readonly cert_url: string | null;
  readonly auth_algo: string | null;
  readonly transmission_sig: string | null;
  readonly webhook_id: string | null;
  readonly webhook_event: PaypalPaymentData;
}

function getHeader(
  headers: Readonly<Record<string, string | undefined>>,
  name: string,
): string | null {
  const wanted = name.toLowerCase();
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === wanted) return value ?? null;
  }
  return null;
}

/** `_verify_notification_origin` request body (controllers/main.py:...). */
export function buildWebhookSignaturePayload(input: {
  readonly headers: Readonly<Record<string, string | undefined>>;
  readonly webhookId: string | null;
  readonly paymentData: PaypalPaymentData;
}): PaypalWebhookSignaturePayload {
  const headers = input.headers;
  return {
    transmission_id: getHeader(headers, 'PAYPAL-TRANSMISSION-ID'),
    transmission_time: getHeader(headers, 'PAYPAL-TRANSMISSION-TIME'),
    cert_url: getHeader(headers, 'PAYPAL-CERT-URL'),
    auth_algo: getHeader(headers, 'PAYPAL-AUTH-ALGO'),
    transmission_sig: getHeader(headers, 'PAYPAL-TRANSMISSION-SIG'),
    webhook_id: input.webhookId,
    webhook_event: input.paymentData,
  };
}

/** `verification.get("verification_status") != "SUCCESS"` is the Forbidden branch. */
export function isWebhookSignatureVerified(verification: {
  readonly verification_status?: string | null;
}): boolean {
  return verification.verification_status === 'SUCCESS';
}

export interface PaypalCardFailure {
  readonly status: 'FAILED';
  readonly state_message: string;
}

/** `_paypal_capture_order` card 3DS liability check (controllers/main.py:...). */
export function getCaptureOrderCardFailure(
  orderDetails: PaypalPaymentData,
): PaypalCardFailure | null {
  const cardInfo = orderDetails.payment_source?.card ?? {};
  const authResult = cardInfo.authentication_result ?? {};
  if (Object.keys(authResult).length > 0 && authResult.liability_shift !== 'POSSIBLE') {
    return { status: 'FAILED', state_message: '3D Secure authentication failed.' };
  }
  return null;
}

/** `_paypal_exchange_setup_token` request body. */
export function getSetupTokenExchangePayload(setupTokenRef: string): Record<string, unknown> {
  return { payment_source: { token: { id: setupTokenRef, type: 'SETUP_TOKEN' } } };
}

/** `_paypal_exchange_setup_token` normalized record. */
export function getSetupTokenExchangeRecord(
  vault: PaypalVaultData & { readonly id: string },
  paymentMethodCode: string,
): Record<string, unknown> {
  return {
    id: vault.id,
    status: 'COMPLETED',
    payment_source: formatVaultPaymentSource(vault, paymentMethodCode),
  };
}

export type PaypalRedirectionAction =
  | 'exchange_setup_token'
  | 'cancel_setup_token'
  | 'capture_order'
  | 'fetch_order';

/** `_handle_redirection` branch selection (controllers/main.py:...). */
export function getRedirectionAction(input: {
  readonly operation: string;
  readonly paymentMethodCode: string;
  readonly isCanceled: boolean;
}): PaypalRedirectionAction {
  if (input.operation === 'validation') {
    return input.isCanceled ? 'cancel_setup_token' : 'exchange_setup_token';
  }
  if (input.paymentMethodCode === 'paypal' || input.paymentMethodCode === 'card') {
    return 'capture_order';
  }
  return 'fetch_order';
}

/** `_handle_redirection`: a canceled fetch-order payment is recorded as CANCELED. */
export function withCanceledStatus(
  normalizedData: Record<string, unknown>,
  isCanceled: boolean,
): Record<string, unknown> {
  return isCanceled ? { ...normalizedData, status: 'CANCELED' } : normalizedData;
}
