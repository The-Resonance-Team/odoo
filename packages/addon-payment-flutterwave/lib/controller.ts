export interface RedirectNotification {
  readonly status?: string;
}

// flutterwave_return_from_checkout (controllers/main.py:21-35): a cancelled
// redirect is not verified because the transaction id is not provided.
export function shouldVerifyRedirect(data: RedirectNotification): boolean {
  return data.status !== 'cancelled';
}

// flutterwave_return_from_authorization (controllers/main.py:37-44)
export function parseAuthorizationResponse(response?: string | null): Record<string, unknown> {
  return response ? (JSON.parse(response) as Record<string, unknown>) : {};
}

export interface WebhookPayload {
  readonly event?: string;
  readonly data?: Record<string, unknown>;
}

export type WebhookSignatureCheck =
  | { readonly valid: true }
  | { readonly valid: false; readonly reason: 'missing' | 'invalid' };

// payment_utils.verify_signature (payment/utils.py): a missing received
// signature, or a mismatch, is rejected.
export function checkWebhookSignature(
  receivedSignature: string | null | undefined,
  expectedSignature: string | null | undefined,
): WebhookSignatureCheck {
  if (!receivedSignature) return { valid: false, reason: 'missing' };
  if (!expectedSignature || receivedSignature !== expectedSignature) {
    return { valid: false, reason: 'invalid' };
  }
  return { valid: true };
}

export interface WebhookPlan {
  readonly paymentData: Record<string, unknown> | null;
  readonly signature: WebhookSignatureCheck | null;
  readonly record: boolean;
}

// flutterwave_webhook (controllers/main.py:46-69): only charge.completed is
// processed, the signature is checked only when a transaction was found, and
// the payment data are recorded only when it is valid.
export function planWebhookProcessing(
  payload: WebhookPayload,
  receivedSignature: string | null | undefined,
  expectedSignature: string | null | undefined,
  transactionFound: boolean,
): WebhookPlan {
  if (payload.event !== 'charge.completed') {
    return { paymentData: null, signature: null, record: false };
  }
  const paymentData = payload.data ?? null;
  if (!transactionFound) return { paymentData, signature: null, record: false };
  const signature = checkWebhookSignature(receivedSignature, expectedSignature);
  return { paymentData, signature, record: signature.valid };
}

export const PAYMENTS_ENDPOINT = 'payments';
export const TOKENIZED_CHARGES_ENDPOINT = 'tokenized-charges';
export const VERIFY_ENDPOINT = 'transactions/verify_by_reference';

export interface VerifyRequest {
  readonly endpoint: string;
  readonly params: { readonly tx_ref: string };
}

// _verify_and_process verification request (controllers/main.py:84-87)
export function buildVerifyRequest(reference: string): VerifyRequest {
  return { endpoint: VERIFY_ENDPOINT, params: { tx_ref: reference } };
}
