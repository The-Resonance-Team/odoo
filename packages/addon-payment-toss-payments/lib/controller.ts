// Pure decision plans of the payment_toss_payments HTTP controllers.
// Source: odoo-old/addons/payment_toss_payments/controllers/main.py
//   _toss_payments_success_return :15-51
//   _toss_payments_failure_return :53-78
//   _toss_payments_webhook       :80-113
//   _fetch_payment_data          :115-129
// Routing, requests, redirects, sudo, record writes and logging stay with the
// caller; these functions only decide which step comes next.

import { HANDLED_WEBHOOK_EVENTS } from './const';

/** Where both return handlers redirect when nothing can be processed. */
export const PAYMENT_STATUS_PAGE = '/payment/status';

/** The redirect both return handlers always end with. */
export interface ReturnRedirectPlan {
  readonly action: 'redirect';
  readonly target: typeof PAYMENT_STATUS_PAGE;
}

const REDIRECT: ReturnRedirectPlan = { action: 'redirect', target: PAYMENT_STATUS_PAGE };

/** The payment confirmation request of the success handler (:39-49). */
export interface ConfirmPlan {
  readonly action: 'confirm';
  readonly method: 'POST';
  readonly endpoint: '/v1/payments/confirm';
  /** `{key: data[key] for key in ("orderId", "paymentKey", "amount")}` (:38). */
  readonly payload: {
    readonly orderId: unknown;
    readonly paymentKey: unknown;
    readonly amount: unknown;
  };
  /** `tx_sudo._record(payment_data)` when the confirmation succeeds (:49). */
  readonly onConfirmed: { readonly action: 'record' };
  /** `tx_sudo._set_error(str(e))` when the confirmation raises (:43-47). */
  readonly onRejected: { readonly action: 'set-error' };
}

/** The amount validation that guards the confirmation (:33-37). */
export interface AmountValidationPlan {
  readonly action: 'validate-amount';
  /** `tx_sudo._validate_amount({"totalAmount": data.get("amount")})` (:36). */
  readonly amountData: { readonly totalAmount: unknown };
  /** The state is not error after validation. */
  readonly whenValid: ConfirmPlan;
  /** The validation set the transaction in error. */
  readonly whenInvalid: ReturnRedirectPlan;
}

export type SuccessReturnPlan = ReturnRedirectPlan | AmountValidationPlan;

export interface ReturnInput {
  readonly data: Readonly<Record<string, unknown>>;
  /** `payment.transaction._search_by_reference("toss_payments", data)` found one. */
  readonly transactionFound: boolean;
  /** `data.get("access_token")`. */
  readonly accessToken: string | null;
  /** `payment_utils.check_access_token(access_token, tx.reference)`. */
  readonly accessTokenValid: boolean;
}

/**
 * `_toss_payments_success_return` (:15-51): with no matching transaction, no
 * access token or an invalid one, redirect. Otherwise validate the returned
 * amount first (the client must not tamper it), then confirm the payment and
 * record the confirmation data, or set the transaction in error.
 */
export function planSuccessReturn(input: ReturnInput): SuccessReturnPlan {
  if (!input.transactionFound) {
    return REDIRECT;
  }
  if (!input.accessToken || !input.accessTokenValid) {
    return REDIRECT;
  }
  return {
    action: 'validate-amount',
    amountData: { totalAmount: input.data.amount },
    whenValid: {
      action: 'confirm',
      method: 'POST',
      endpoint: '/v1/payments/confirm',
      payload: {
        orderId: input.data.orderId,
        paymentKey: input.data.paymentKey,
        amount: input.data.amount,
      },
      onConfirmed: { action: 'record' },
      onRejected: { action: 'set-error' },
    },
    whenInvalid: REDIRECT,
  };
}

export type FailureReturnPlan =
  | ReturnRedirectPlan
  | { readonly action: 'set-error'; readonly message: string };

/**
 * `_toss_payments_failure_return` (:53-78): with no matching transaction, no
 * access token or an invalid one, redirect. Otherwise set the transaction in
 * error with `{message} ({code})`.
 */
export function planFailureReturn(input: ReturnInput): FailureReturnPlan {
  if (!input.transactionFound) {
    return REDIRECT;
  }
  if (!input.accessToken || !input.accessTokenValid) {
    return REDIRECT;
  }
  return {
    action: 'set-error',
    message: `${String(input.data.message)} (${String(input.data.code)})`,
  };
}

/** The transaction fields the webhook decision reads (:104-110). */
export interface WebhookTransaction {
  readonly reference: string;
  readonly paymentSecret: string | null;
}

export interface WebhookInput {
  /** `event_data.get("eventType")` (:94). */
  readonly eventType: string | null | undefined;
  /** `event_data.get("data")` (:96). */
  readonly paymentData: Readonly<Record<string, unknown>> | null;
  /** The transaction `_search_by_reference("toss_payments", payment_data)` found. */
  readonly transaction: WebhookTransaction | null;
}

export type WebhookPlan =
  | { readonly action: 'none' }
  | {
      /** `payment_utils.verify_signature(received, expected)` (:104-107). */
      readonly action: 'verify-signature';
      readonly receivedSignature: unknown;
      readonly expectedSignature: string;
      /** `tx_sudo._record(payment_data)` when the signature matches (:111-112). */
      readonly onValid: {
        readonly action: 'record';
        readonly paymentData: Readonly<Record<string, unknown>>;
      };
    }
  | {
      /** `_fetch_payment_data(tx_sudo)` (:108-110, :115-129). */
      readonly action: 'fetch-payment-data';
      readonly method: 'GET';
      readonly endpoint: string;
      /** `tx_sudo._record(payment_data)` when the fetched data is non-empty. */
      readonly onFetched: { readonly action: 'record-if-present' };
      /** A ValidationError is logged and the empty dict returned (:125-129). */
      readonly onFailed: { readonly action: 'ignore' };
    };

/**
 * `_toss_payments_webhook` (:80-113): only PAYMENT_STATUS_CHANGED events are
 * handled, and only for a transaction matching the event's order reference.
 * With a stored payment secret the event signature is verified before the
 * received data is recorded; without one the payment data is fetched from the
 * API first and recorded only if the fetch returns something.
 */
export function planWebhookEvent(input: WebhookInput): WebhookPlan {
  if (!input.eventType || !HANDLED_WEBHOOK_EVENTS.has(input.eventType)) {
    return { action: 'none' };
  }
  if (!input.paymentData || !input.transaction) {
    return { action: 'none' };
  }
  if (input.transaction.paymentSecret) {
    return {
      action: 'verify-signature',
      receivedSignature: input.paymentData.secret,
      expectedSignature: input.transaction.paymentSecret,
      onValid: { action: 'record', paymentData: input.paymentData },
    };
  }
  return {
    action: 'fetch-payment-data',
    method: 'GET',
    endpoint: `/v1/payments/orders/${input.transaction.reference}`,
    onFetched: { action: 'record-if-present' },
    onFailed: { action: 'ignore' },
  };
}
