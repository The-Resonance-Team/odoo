// Pure ports of the pos.order payment, rounding and state checks of Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_order.py
//   _compute_refund_related_fields :427-431
//   _compute_is_invoiced           :439-446
//   _compute_margin                :479-489
//   _is_pos_order_paid             :788-794
//   _get_rounded_amount            :796-806
//   action_pos_order_paid          :831-855
//
// Odoo raises UserError on a refusal; the port returns the decision.

import { floatIsZero, floatRound } from '@odoo/pkg-currency/float-round';
import { roundCurrency } from '@odoo/pkg-currency';

import type { CashRoundingMethod } from './order-totals';
import type { OpaqueId } from './common';

export interface PaymentLine {
  readonly amount: number;
  readonly paymentMethodType: string;
}

export interface OrderRoundingInput {
  readonly cashRounding: boolean;
  readonly roundingMethod?: CashRoundingMethod | null;
  readonly onlyRoundCashMethod: boolean;
  readonly payments: readonly PaymentLine[];
  /** `res.currency.rounding` of the order currency. */
  readonly currencyRounding: number;
}

/**
 * _get_rounded_amount: the cash rounding of the config, applied to the whole
 * amount unless only the cash method is rounded, in which case only the
 * residual settled in cash is rounded; then the currency rounding.
 */
export function getRoundedAmount(
  amount: number,
  input: OrderRoundingInput,
  forceRound = false,
): number {
  let result = amount;
  const rounding = input.roundingMethod;
  if (input.cashRounding && rounding) {
    if (forceRound || !input.onlyRoundCashMethod) {
      result = floatRound(result, {
        precisionRounding: rounding.rounding,
        roundingMethod: rounding.roundingMethod,
      });
    } else if (input.payments.some((payment) => payment.paymentMethodType === 'cash')) {
      // Only round the residual settled in cash: non-cash payments pay their exact share.
      const nonCashAmount = input.payments
        .filter((payment) => payment.paymentMethodType !== 'cash')
        .reduce((sum, payment) => sum + payment.amount, 0);
      result =
        nonCashAmount +
        floatRound(result - nonCashAmount, {
          precisionRounding: rounding.rounding,
          roundingMethod: rounding.roundingMethod,
        });
    }
  }
  return roundCurrency(result, input.currencyRounding);
}

export interface PosOrderPaidInput extends OrderRoundingInput {
  readonly amountTotal: number;
  readonly amountPaid: number;
  readonly refundedOrderAmountTotal?: number;
  readonly refundedOrderAmountPaid?: number;
}

/**
 * _is_pos_order_paid: a total refund (the refunded order and this one cancel
 * out) is checked against what was paid on the original order; otherwise the
 * rounded total is compared with the paid amount at the currency rounding.
 */
export function isPosOrderPaid(input: PosOrderPaidInput): boolean {
  let amountTotal = input.amountTotal;
  const refundedTotal = input.refundedOrderAmountTotal ?? 0;
  if (floatIsZero(refundedTotal + amountTotal, { precisionRounding: input.currencyRounding })) {
    amountTotal = -(input.refundedOrderAmountPaid ?? 0);
  }
  return floatIsZero(getRoundedAmount(amountTotal, input) - input.amountPaid, {
    precisionRounding: input.currencyRounding,
  });
}

export interface OrderPaidInput extends OrderRoundingInput {
  readonly amountTotal: number;
  readonly amountPaid: number;
}

export type OrderPaidCheck =
  | { readonly kind: 'paid' }
  | {
      readonly kind: 'rounding-tolerance';
      readonly difference: number;
      readonly maxDifference: number;
    }
  | {
      readonly kind: 'not-paid';
      readonly difference: number;
      readonly maxDifference?: number;
    };

/**
 * action_pos_order_paid: paid at the currency rounding of the (rounded) total;
 * with cash rounding, a difference at most half the rounding (a full rounding
 * for the other methods) is accepted and the order is still marked paid.
 * Odoo raises UserError on a refusal; the caller does.
 */
export function checkOrderPaid(input: OrderPaidInput): OrderPaidCheck {
  const rounding = input.roundingMethod;
  let total = input.amountTotal;
  const roundsWholeTotal =
    !input.cashRounding ||
    (input.onlyRoundCashMethod &&
      !input.payments.some((payment) => payment.paymentMethodType === 'cash'));
  if (!roundsWholeTotal && rounding) {
    total = floatRound(total, {
      precisionRounding: rounding.rounding,
      roundingMethod: rounding.roundingMethod,
    });
  }
  if (floatIsZero(total - input.amountPaid, { precisionRounding: input.currencyRounding })) {
    return { kind: 'paid' };
  }
  if (!input.cashRounding || !rounding) {
    return {
      kind: 'not-paid',
      difference: roundCurrency(total - input.amountPaid, input.currencyRounding),
    };
  }
  const maxDifference = roundCurrency(
    rounding.roundingMethod === 'HALF-UP' ? rounding.rounding / 2 : rounding.rounding,
    input.currencyRounding,
  );
  const difference = roundCurrency(input.amountTotal - input.amountPaid, input.currencyRounding);
  if (Math.abs(difference) <= maxDifference) {
    return { kind: 'rounding-tolerance', difference, maxDifference };
  }
  return { kind: 'not-paid', difference, maxDifference };
}

export interface OrderMarginInput {
  readonly lineMargins: readonly number[];
  readonly lineSubtotals: readonly number[];
  readonly isTotalCostComputed: boolean;
  readonly isRefundOrNegative: boolean;
  readonly currencyRounding: number;
}

export interface OrderMargin {
  readonly margin: number;
  readonly marginPercent: number;
}

/**
 * _compute_margin: zero until every line cost is computed; then the sum of the
 * line margins and the margin over the signed rounded untaxed total.
 */
export function computeOrderMargin(input: OrderMarginInput): OrderMargin {
  if (!input.isTotalCostComputed) return { margin: 0, marginPercent: 0 };
  const sign = input.isRefundOrNegative ? -1 : 1;
  const margin = input.lineMargins.reduce((sum, value) => sum + value, 0);
  const subtotal = input.lineSubtotals.reduce((sum, value) => sum + value, 0);
  const amountUntaxed = roundCurrency(subtotal, input.currencyRounding) * sign;
  const isZero = floatIsZero(amountUntaxed, { precisionRounding: input.currencyRounding });
  return { margin, marginPercent: (!isZero && margin / amountUntaxed) || 0 };
}

export interface RefundRelatedLine {
  /** `line.refund_orderline_ids.order_id` ids. */
  readonly refundOrderLineOrderIds: readonly OpaqueId[];
  /** `line.refunded_orderline_id.order_id`, null when the line is not a refund. */
  readonly refundedOrderLineOrderId: OpaqueId | null;
}

export interface RefundRelatedFields {
  readonly refundOrdersCount: number;
  readonly refundedOrderId: OpaqueId | null;
}

/**
 * _compute_refund_related_fields: how many distinct orders were refunded from
 * this order and the first order this order refunds.
 */
export function computeRefundRelatedFields(
  lines: readonly RefundRelatedLine[],
): RefundRelatedFields {
  const orderIds = new Set<OpaqueId>();
  let refundedOrderId: OpaqueId | null = null;
  for (const line of lines) {
    for (const id of line.refundOrderLineOrderIds) orderIds.add(id);
    if (refundedOrderId === null && line.refundedOrderLineOrderId !== null) {
      refundedOrderId = line.refundedOrderLineOrderId;
    }
  }
  return { refundOrdersCount: orderIds.size, refundedOrderId };
}

export interface InvoicedInput {
  readonly accountMoveId: OpaqueId | null;
  readonly sessionMoveIds: readonly OpaqueId[];
}

export interface InvoicedFields {
  readonly isSinglyInvoiced: boolean;
  readonly isGloballyInvoiced: boolean;
  readonly invoiceStatus: 'invoiced' | 'to_invoice';
}

/**
 * _compute_is_invoiced: the order's move is either outside the session moves
 * (a single invoice) or part of them (a global closing entry); only a single
 * invoice marks the order invoiced.
 */
export function computeIsInvoiced(input: InvoicedInput): InvoicedFields {
  const hasMove = input.accountMoveId !== null;
  const inSession = hasMove && input.sessionMoveIds.includes(input.accountMoveId as OpaqueId);
  const isSinglyInvoiced = hasMove && !inSession;
  return {
    isSinglyInvoiced,
    isGloballyInvoiced: hasMove && inSession,
    invoiceStatus: isSinglyInvoiced ? 'invoiced' : 'to_invoice',
  };
}
