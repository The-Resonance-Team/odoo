// Pure ports of the pos.payment checks and of the payment aggregation of
// Odoo 20.
// Source: odoo-old/addons/point_of_sale/models/pos_payment.py
//   _compute_display_name   :81-87
//   _check_amount           :89-93
//   _check_payment_method_id :95-104
// and odoo-old/addons/point_of_sale/models/pos_order.py
//   _compute_amount_paid                :238-240
//   _process_payment_lines (change part) :255-275
//   _prepare_account_move_line_data_for_payments :1502-1575
//
// Odoo raises ValidationError/UserError; the port returns the reason.

import { floatIsZero } from '@odoo/pkg-currency/float-round';

import type { OpaqueId, CheckResult } from './common';

export interface PaymentAmount {
  readonly amount: number;
  /** `payment_status`; empty or 'done' counts as paid, anything else does not. */
  readonly paymentStatus?: string | null;
}

/** _compute_amount_paid: the sum of the payments that are done (or have no status yet). */
export function computeAmountPaid(payments: readonly PaymentAmount[]): number {
  return payments
    .filter((payment) => !payment.paymentStatus || payment.paymentStatus === 'done')
    .reduce((sum, payment) => sum + payment.amount, 0);
}

export interface PaymentDisplayNameInput {
  readonly name?: string | null;
  readonly amount: number;
  /** `res.currency.format`, supplied by the caller. */
  readonly formatAmount: (amount: number) => string;
}

/** _compute_display_name: the label and the formatted amount, or just the amount. */
export function computePaymentDisplayName(input: PaymentDisplayNameInput): string {
  const formatted = input.formatAmount(input.amount);
  return input.name ? `${input.name} ${formatted}` : formatted;
}

export interface PaymentEditableInput {
  readonly orderState: string;
  readonly hasAccountMove: boolean;
}

/** _check_amount: a payment of a posted order or of an invoiced order cannot change. */
export function isPaymentEditable(input: PaymentEditableInput): boolean {
  return !(input.orderState === 'done' || input.hasAccountMove);
}

export interface PaymentMethodAllowedInput {
  readonly paymentMethodId: OpaqueId;
  readonly configPaymentMethodIds: readonly OpaqueId[];
  readonly paymentMethodType: string;
  readonly partnerId: OpaqueId | null;
}

/** _check_payment_method_id: the method must be allowed by the config, and pay later needs a customer. */
export function checkPaymentMethodAllowed(
  input: PaymentMethodAllowedInput,
): CheckResult<'not-allowed' | 'customer-required'> {
  if (!input.configPaymentMethodIds.includes(input.paymentMethodId)) {
    return { ok: false, reason: 'not-allowed' };
  }
  if (input.paymentMethodType === 'pay_later' && input.partnerId === null) {
    return { ok: false, reason: 'customer-required' };
  }
  return { ok: true };
}

export interface ForeignCurrency {
  readonly id: OpaqueId;
  readonly rate: number;
}

export interface ChangePaymentInput {
  /** The order is still a draft: no change payment is created. */
  readonly draft: boolean;
  /** `order.amount_return`. */
  readonly amountReturn: number;
  /** `res.currency.rounding`. */
  readonly currencyRounding: number;
  readonly cashPaymentMethodId: OpaqueId | null;
  /** `order.payment_ids[0].foreign_currency_id`, null when the first payment has none. */
  readonly firstPaymentForeignCurrency?: ForeignCurrency | null;
}

export interface ChangePaymentValues {
  readonly name: 'return';
  readonly amount: number;
  readonly paymentMethodId: OpaqueId;
  readonly isChange: true;
  readonly amountCurrency?: number;
  readonly foreignCurrencyId?: OpaqueId;
}

export type ChangePaymentPlan =
  | { readonly kind: 'none' }
  | { readonly kind: 'missing-cash-payment-method' }
  | { readonly kind: 'create'; readonly values: ChangePaymentValues };

/**
 * The change part of _process_payment_lines: a non-draft order with a returned
 * amount needs the cash payment method and gets a 'return' payment, converted
 * in the first payment's foreign currency when it has one.
 */
export function planChangePayment(input: ChangePaymentInput): ChangePaymentPlan {
  if (input.draft) return { kind: 'none' };
  if (floatIsZero(input.amountReturn, { precisionRounding: input.currencyRounding })) {
    return { kind: 'none' };
  }
  if (input.cashPaymentMethodId === null) return { kind: 'missing-cash-payment-method' };
  const foreignCurrency = input.firstPaymentForeignCurrency ?? null;
  return {
    kind: 'create',
    values: {
      name: 'return',
      amount: input.amountReturn,
      paymentMethodId: input.cashPaymentMethodId,
      isChange: true,
      ...(foreignCurrency
        ? {
            amountCurrency: input.amountReturn * foreignCurrency.rate,
            foreignCurrencyId: foreignCurrency.id,
          }
        : {}),
    },
  };
}

export interface MoveLinePayment {
  readonly paymentMethodId: OpaqueId;
  readonly paymentMethodName: string;
  readonly paymentMethodType: string;
  readonly orderPartnerId: OpaqueId | null;
  readonly orderPartnerName?: string | null;
  /** The currency of the order (`payment.currency_id`). */
  readonly currencyId: OpaqueId;
  readonly foreignCurrencyId: OpaqueId | null;
  readonly amount: number;
  readonly amountCurrency: number;
}

export interface AggregatedMoveLinePayment {
  readonly paymentMethodId: OpaqueId;
  readonly foreignCurrencyId: OpaqueId | null;
  /** The partner line the payment belongs to: the order customer for pay later, else the given partner. */
  readonly partnerId: OpaqueId | null;
  readonly name: string;
  readonly amount: number;
  readonly amountCurrency: number;
}

/**
 * _prepare_account_move_line_data_for_payments, aggregation only: payments
 * are grouped per (payment method, real foreign currency, partner), in first
 * seen order. A payment in the order currency is not a foreign payment even
 * when the UI stored a currency on it. The move-line values are the caller's.
 */
export function aggregateMoveLinePayments(
  payments: readonly MoveLinePayment[],
  partnerId: OpaqueId | null = null,
): AggregatedMoveLinePayment[] {
  const groups = new Map<string, AggregatedMoveLinePayment>();
  for (const payment of payments) {
    const foreignCurrencyId =
      payment.foreignCurrencyId === payment.currencyId ? null : payment.foreignCurrencyId;
    const linePartnerId =
      payment.paymentMethodType === 'pay_later' ? payment.orderPartnerId : partnerId;
    const key = `${String(payment.paymentMethodId)}|${String(foreignCurrencyId)}|${String(linePartnerId)}`;
    const existing = groups.get(key);
    if (existing) {
      groups.set(key, {
        ...existing,
        amount: existing.amount + payment.amount,
        amountCurrency: existing.amountCurrency + payment.amountCurrency,
      });
      continue;
    }
    const name =
      payment.paymentMethodType === 'pay_later' && payment.orderPartnerName
        ? `${payment.paymentMethodName} - ${payment.orderPartnerName}`
        : payment.paymentMethodName;
    groups.set(key, {
      paymentMethodId: payment.paymentMethodId,
      foreignCurrencyId,
      partnerId: linePartnerId,
      name,
      amount: payment.amount,
      amountCurrency: payment.amountCurrency,
    });
  }
  return [...groups.values()];
}
