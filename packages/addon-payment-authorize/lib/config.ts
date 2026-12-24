// Pure constants and mappings of the Authorize.Net payment provider.
// Source: odoo-old/addons/payment_authorize/const.py
//   PAYMENT_REQUEST_ROUTE :3
//   WEBHOOK_ROUTE :4
//   DEFAULT_PAYMENT_METHOD_CODES :7
//   PAYMENT_METHODS_MAPPING :10-15
//   TRANSACTION_STATUS_MAPPING :19-24
//   WEBHOOK_EVENT_TYPE_MAPPING :27-34
//   HANDLED_WEBHOOK_EVENTS :37

/** The direct-payment request route (const.py:3). */
export const PAYMENT_REQUEST_ROUTE = '/payment/authorize/payment';

/** The webhook route (const.py:4). */
export const WEBHOOK_ROUTE = '/payment/authorize/webhook';

/** The default primary payment methods to activate (const.py:7). */
export const DEFAULT_PAYMENT_METHOD_CODES: ReadonlySet<string> = new Set([
  'ach_direct_debit',
  'card',
]);

/** Odoo payment method code to Authorize.Net code (const.py:10-15). */
export const PAYMENT_METHODS_MAPPING: Readonly<Record<string, string>> = {
  ach_direct_debit: 'echeck',
  amex: 'americanexpress',
  card: 'creditcard',
  diners: 'dinersclub',
};

export type TransactionStatusGroup = 'authorized' | 'captured' | 'voided' | 'refunded';

/** Authorize.Net transaction statuses grouped per Odoo transaction status (const.py:19-24). */
export const TRANSACTION_STATUS_MAPPING: Readonly<
  Record<TransactionStatusGroup, readonly string[]>
> = {
  authorized: ['authorizedPendingCapture', 'capturedPendingSettlement'],
  captured: ['settledSuccessfully'],
  voided: ['voided'],
  refunded: ['refundPendingSettlement', 'refundSettledSuccessfully'],
};

/** Webhook event type to Odoo transaction type (const.py:27-34). */
export const WEBHOOK_EVENT_TYPE_MAPPING: Readonly<Record<string, string>> = {
  'net.authorize.payment.authcapture.created': 'auth_capture',
  'net.authorize.payment.authorization.created': 'auth_only',
  'net.authorize.payment.capture.created': 'auth_capture',
  'net.authorize.payment.priorAuthCapture.created': 'prior_auth_capture',
  'net.authorize.payment.refund.created': 'refund',
  'net.authorize.payment.void.created': 'void',
};

/** The webhook event types the addon handles (const.py:37). */
export const HANDLED_WEBHOOK_EVENTS: ReadonlySet<string> = new Set(
  Object.keys(WEBHOOK_EVENT_TYPE_MAPPING),
);

/**
 * The status group of an Authorize.Net transaction status, or null.
 * The groups and their order are Odoo's dict order (const.py:19-24).
 */
export function transactionStatusGroup(
  status: string | null | undefined,
): TransactionStatusGroup | null {
  if (!status) {
    return null;
  }
  for (const group of Object.keys(TRANSACTION_STATUS_MAPPING) as TransactionStatusGroup[]) {
    if (TRANSACTION_STATUS_MAPPING[group].includes(status)) {
      return group;
    }
  }
  return null;
}

/**
 * The generic Odoo payment method code for an Authorize.Net code.
 * `payment_provider._get_pm_from_code` inverts the mapping; a code that is
 * not a mapped value is kept as-is, and an empty code means no method.
 */
export function resolvePaymentMethodCode(
  providerCode: string | null | undefined,
  mapping: Readonly<Record<string, string>> = PAYMENT_METHODS_MAPPING,
): string | null {
  const specificCode = (providerCode ?? '').toLowerCase();
  if (!specificCode) {
    return null;
  }
  for (const [genericCode, mappedCode] of Object.entries(mapping)) {
    if (mappedCode === specificCode) {
      return genericCode;
    }
  }
  return specificCode;
}
