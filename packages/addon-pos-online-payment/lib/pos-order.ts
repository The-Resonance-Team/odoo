// Pure port of Odoo 20 pos_online_payment/models/pos_order.py.
// The order recordset, its config and the searches stay with the caller; the
// functions here take the values those reads produce.

import { compareCurrencyAmounts, isCurrencyZero, roundCurrency } from '@odoo/pkg-currency';

export interface AmountUnpaidInput {
  amountTotal: number;
  amountPaid: number;
  /** `point_of_sale`'s `_get_rounded_amount(amount_total)`; that base stays with the caller. */
  roundedAmountTotal: number;
  /** The order currency rounding. */
  rounding: number;
  cashRounding: boolean;
  onlyRoundCashMethod: boolean;
}

/**
 * `PosOrder.get_amount_unpaid` (`pos_order.py:17-22`): with cash rounding
 * limited to cash methods an online payment settles the exact residual,
 * otherwise the rounded total is the base. Both branches round at the
 * currency.
 */
export function getAmountUnpaid(input: AmountUnpaidInput): number {
  if (input.cashRounding && input.onlyRoundCashMethod) {
    return roundCurrency(input.amountTotal - input.amountPaid, input.rounding);
  }
  return roundCurrency(input.roundedAmountTotal - input.amountPaid, input.rounding);
}

/**
 * `_check_next_online_payment_amount` (`pos_order.py:63-65`): the amount is
 * between zero and the unpaid amount, both bounds compared at the currency
 * rounding.
 */
export function checkNextOnlinePaymentAmount(
  amount: number,
  amountUnpaid: number,
  rounding: number,
): boolean {
  return (
    compareCurrencyAmounts(amount, 0, rounding) >= 0 &&
    compareCurrencyAmounts(amount, amountUnpaid, rounding) <= 0
  );
}

/**
 * `_get_checked_next_online_payment_amount` (`pos_order.py:67-70`): the
 * amount when it passes the check, null otherwise (Odoo returns False).
 */
export function getCheckedNextOnlinePaymentAmount(
  amount: number,
  amountUnpaid: number,
  rounding: number,
): number | null {
  return checkNextOnlinePaymentAmount(amount, amountUnpaid, rounding) ? amount : null;
}

export interface OnlinePaymentSummary {
  payment_method_id: number;
  amount: number;
}

export interface OnlinePaymentsDataInput {
  id: number;
  /** `state` is one of draft, paid, done, cancel, invoiced. */
  state: string;
  amountTotal: number;
  amountPaid: number;
  roundedAmountTotal: number;
  rounding: number;
  cashRounding: boolean;
  onlyRoundCashMethod: boolean;
  /** Already-read online payments of the order. */
  onlinePayments: readonly OnlinePaymentSummary[];
  /** `false` or `undefined` leaves the stored amount unchanged, like Odoo's default. */
  nextOnlinePaymentAmount?: number | false;
  modulePosRestaurant: boolean;
  trustedConfigCount: number;
}

export interface OnlinePaymentsDataResult {
  id: number;
  /** True when Odoo returns the `paid_order` key; its read payload is the caller's. */
  paidOrder: boolean;
  onlinePayments?: OnlinePaymentSummary[];
  amountUnpaid?: number;
  /** The order was probably created only for the online flow: clean its lines and delete it. */
  deleted?: boolean;
  /** The value to store in `next_online_payment_amount`. */
  nextOnlinePaymentAmount?: number;
}

/**
 * The decision half of `get_and_set_online_payments_data`
 * (`pos_order.py:29-61`): a paid order returns its paid payload; otherwise
 * the unpaid amount is computed and a provided next amount either marks the
 * order for deletion (zero, no online payment, draft, not restaurant, no
 * trusted config) or is accepted when it passes the check. The search, the
 * read and the unlink stay with the caller.
 */
export function getAndSetOnlinePaymentsData(
  input: OnlinePaymentsDataInput,
): OnlinePaymentsDataResult {
  if (input.state === 'paid' || input.state === 'done') {
    return { id: input.id, paidOrder: true };
  }

  const amountUnpaid = getAmountUnpaid(input);
  const result: OnlinePaymentsDataResult = {
    id: input.id,
    paidOrder: false,
    onlinePayments: [...input.onlinePayments],
    amountUnpaid,
  };

  const next = input.nextOnlinePaymentAmount;
  if (typeof next === 'number') {
    if (
      isCurrencyZero(next, input.rounding) &&
      input.onlinePayments.length === 0 &&
      input.state === 'draft' &&
      !input.modulePosRestaurant &&
      input.trustedConfigCount === 0
    ) {
      result.deleted = true;
    } else if (checkNextOnlinePaymentAmount(next, amountUnpaid, input.rounding)) {
      result.nextOnlinePaymentAmount = next;
    }
  }

  return result;
}

/**
 * The search domain of `_clean_payment_lines` (`pos_order.py:24-27`): the
 * order's online-method payments that carry no accounting payment. The
 * unlink stays with the caller.
 */
export function onlinePaymentLinesToCleanDomain(posOrderId: number): unknown[] {
  return [
    '&',
    ['pos_order_id', '=', posOrderId],
    ['online_account_payment_id', '=', false],
    ['payment_method_id.type', '=', 'online'],
  ];
}

/** A command triple of the POS order payload, e.g. `[0, 0, { ... }]`. */
export type PosCommand = readonly unknown[];

/**
 * `_process_order`'s draft filter (`pos_order.py:72-82`): a draft order
 * never keeps a create/update payment command for an online payment method.
 */
export function shouldFilterDraftOrderPayments(
  state: string | undefined,
  onlinePaymentMethodCount: number,
): boolean {
  return state === 'draft' && onlinePaymentMethodCount > 0;
}

/** The filter itself: keep non-create/update commands and payments of other methods. */
export function filterDraftOrderPaymentCommands(
  paymentCommands: readonly PosCommand[] | undefined,
  onlinePaymentMethodIds: readonly number[],
): PosCommand[] {
  const onlineIds = new Set(onlinePaymentMethodIds);
  return (paymentCommands ?? []).filter((command) => {
    const operation = command[0];
    if (operation !== 0 && operation !== 1) return true;
    const values = command[2] as { payment_method_id?: number } | undefined;
    return (
      !values || values.payment_method_id === undefined || !onlineIds.has(values.payment_method_id)
    );
  });
}
