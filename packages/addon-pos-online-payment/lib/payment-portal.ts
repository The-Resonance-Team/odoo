// Pure port of Odoo 20 pos_online_payment/controllers/payment_portal.py,
// first half: order access, the amount to pay and the pay page routing.
// The controller, the recordsets and the rendering stay with the caller.

import { compareCurrencyAmounts, roundCurrency } from '@odoo/pkg-currency';

import { getCheckedNextOnlinePaymentAmount } from './pos-order';

export const ORDER_CANCELLED = 'The order has been cancelled.';
export const SESSION_NOT_OPENED = 'The POS session is not opened.';
export const NO_ONLINE_PAYMENT_METHOD =
  'There is no online payment method configured for this Point of Sale order.';

/**
 * The state check after `_document_check_access`
 * (`payment_portal.py:14-24`): a cancelled order is refused. The access token
 * check itself is ORM.
 */
export function orderAccessError(state: string): string | null {
  return state === 'cancel' ? ORDER_CANCELLED : null;
}

/** `_ensure_session_open` (`payment_portal.py:26-29`). */
export function sessionOpenError(sessionState: string): string | null {
  return sessionState === 'closed' ? SESSION_NOT_OPENED : null;
}

/**
 * `_is_valid_amount` (`payment_portal.py:55-57`): a positive amount at the
 * currency rounding. Odoo also requires a float instance; every JS number is
 * one, so only finiteness is added.
 */
export function isValidAmount(amount: number | null | undefined, rounding: number): boolean {
  return (
    typeof amount === 'number' &&
    Number.isFinite(amount) &&
    compareCurrencyAmounts(amount, 0, rounding) > 0
  );
}

export interface AmountToPayInput {
  state: string;
  /** `order.get_amount_unpaid()`. */
  orderAmountUnpaid: number;
  /** Amounts of pending/authorized/done transactions without a POS payment. */
  processingTransactionAmounts: readonly number[];
  /** `order._get_checked_next_online_payment_amount()` input, before the check. */
  nextOnlinePaymentAmount: number | null;
  rounding: number;
}

/**
 * `_get_amount_to_pay` (`payment_portal.py:37-53`): nothing for a paid order,
 * the unpaid amount minus transactions still being processed, capped by the
 * cashier's next amount when it is valid.
 */
export function getAmountToPay(input: AmountToPayInput): number {
  if (input.state === 'paid' || input.state === 'done') return 0;

  let amountUnpaid = input.orderAmountUnpaid;
  if (input.processingTransactionAmounts.length > 0) {
    const processing = input.processingTransactionAmounts.reduce(
      (total, amount) => total + amount,
      0,
    );
    amountUnpaid = roundCurrency(amountUnpaid - processing, input.rounding);
  }

  const next = input.nextOnlinePaymentAmount;
  const amount =
    next === null
      ? null
      : getCheckedNextOnlinePaymentAmount(next, input.orderAmountUnpaid, input.rounding);
  if (amount !== null && isValidAmount(amount, input.rounding)) {
    return Math.min(amount, amountUnpaid);
  }
  return amountUnpaid;
}

/** `_new_url_params` (`payment_portal.py:69-75`), insertion order preserved. */
export function newUrlParams(
  accessToken: string,
  exitRoute?: string | null,
): Record<string, string> {
  const params: Record<string, string> = { access_token: accessToken };
  if (exitRoute) params.exit_route = exitRoute;
  return params;
}

// application/x-www-form-urlencoded, like Werkzeug url_encode / Python quote_plus:
// spaces become '+', and everything outside A-Za-z0-9_.-~ is percent-encoded.
function formEncodeComponent(value: string): string {
  return encodeURIComponent(value)
    .replace(/[!'()*]/g, (character) => `%${character.charCodeAt(0).toString(16).toUpperCase()}`)
    .replace(/%20/g, '+');
}

/** Werkzeug `url_encode`: form encoding of the parameter object, insertion order kept. */
export function urlEncodeParams(params: Readonly<Record<string, string>>): string {
  return Object.entries(params)
    .map(([key, value]) => `${formEncodeComponent(key)}=${formEncodeComponent(value)}`)
    .join('&');
}

/** `_get_pay_route` (`payment_portal.py:78-80`). */
export function payRoute(
  posOrderId: number,
  accessToken: string,
  exitRoute?: string | null,
): string {
  return `/pos/pay/${posOrderId}?${urlEncodeParams(newUrlParams(accessToken, exitRoute))}`;
}

/** `_get_landing_route` (`payment_portal.py:82-87`). */
export function landingRoute(
  posOrderId: number,
  accessToken: string,
  exitRoute?: string | null,
  txId?: number | null,
): string {
  const params = newUrlParams(accessToken, exitRoute);
  if (txId) params.tx_id = String(txId);
  return `/pos/pay/confirmation/${posOrderId}?${urlEncodeParams(params)}`;
}

/** A kiosk order drops the exit route (`payment_portal.py:122-123`). */
export function effectiveExitRoute(
  source: string | null | undefined,
  exitRoute: string | null | undefined,
): string | null {
  return source === 'kiosk' ? null : (exitRoute ?? null);
}

/**
 * The rendering decisions of `pos_order_pay` (`payment_portal.py:90-164`):
 * an inactive currency renders without it; an invalid amount redirects to the
 * exit route when there is one, otherwise renders without an amount.
 */
export interface PayPageDecision {
  redirectRoute: string | null;
  currency: number | false;
  amount: number | false;
}

export function decidePayPage(input: {
  currencyActive: boolean;
  currencyId: number;
  amountToPay: number;
  exitRoute?: string | null;
  rounding: number;
}): PayPageDecision {
  if (!input.currencyActive) {
    return { redirectRoute: null, currency: false, amount: false };
  }
  if (!isValidAmount(input.amountToPay, input.rounding)) {
    if (input.exitRoute) {
      return { redirectRoute: input.exitRoute, currency: input.currencyId, amount: false };
    }
    return { redirectRoute: null, currency: input.currencyId, amount: false };
  }
  return { redirectRoute: null, currency: input.currencyId, amount: input.amountToPay };
}

/**
 * `_get_allowed_providers_sudo` (`payment_portal.py:59-67`): the providers that
 * are both available for the payment context and configured on the method,
 * keeping the available order.
 */
export function intersectAllowedProviders(
  availableProviderIds: readonly number[],
  paymentMethodProviderIds: readonly number[],
): number[] {
  const allowed = new Set(paymentMethodProviderIds);
  return availableProviderIds.filter((id) => allowed.has(id));
}
