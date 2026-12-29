// Pure decisions of payment_mollie/controllers/main.py (pinned 20.0,
// 67611077d3ee). The HTTP routes, request/response objects and redirects stay
// with the caller.

/** What _verify_and_process does next (controllers/main.py:68-75). */
export type PaymentVerificationPlan =
  | { readonly action: 'skip' }
  | { readonly action: 'fetch'; readonly endpoint: string };

/**
 * _verify_and_process: a payment data set that matches no transaction is
 * ignored; otherwise the transaction's provider reference is fetched from
 * Mollie and recorded by the caller.
 */
export function planPaymentVerification(
  transactionFound: boolean,
  providerReference: string,
): PaymentVerificationPlan {
  if (!transactionFound) {
    return { action: 'skip' };
  }
  return { action: 'fetch', endpoint: `/payments/${providerReference}` };
}

/** The webhook response: a 503 when processing failed, else the empty ack. */
export type WebhookResult = 'service-unavailable' | 'acknowledge';

/**
 * mollie_webhook (controllers/main.py:59-65): a ValidationError is re-raised
 * as ServiceUnavailable (HTTP 503); any other outcome returns an empty string
 * to acknowledge the notification.
 */
export function getWebhookResult(processingFailed: boolean): WebhookResult {
  return processingFailed ? 'service-unavailable' : 'acknowledge';
}
