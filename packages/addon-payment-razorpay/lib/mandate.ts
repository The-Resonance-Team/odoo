// Pure mandate and limit decisions of payment_razorpay.
// Sources: addons/payment_razorpay/models/payment_token.py:12-50 and
// payment_transaction.py:164-197 (Odoo 20 @ 67611077d3ee). The INR currency
// lookup and res.currency._convert stay with the caller: conversion is passed
// in as a plain function.
import { roundCurrency } from '@odoo/pkg-currency';

import { MANDATE_MAX_AMOUNT } from './const';

/** The eMandate cap in INR for a transaction, defaulting to 100000. */
export function mandateMaxAmountInr(paymentMethodCode: string | null | undefined): number {
  return MANDATE_MAX_AMOUNT[paymentMethodCode ?? ''] ?? 100000;
}

/** The eMandate cap in INR for the token warning, defaulting to the card cap. */
export function warningMandateMaxAmountInr(paymentMethodCode: string | null | undefined): number {
  return MANDATE_MAX_AMOUNT[paymentMethodCode ?? ''] ?? MANDATE_MAX_AMOUNT['card'];
}

export interface MandateMaxAmountInput {
  readonly paymentMethodCode: string | null | undefined;
  /** `_get_mandate_values()`: the linked document's values, in major units. */
  readonly mandateValues: Readonly<Record<string, number>>;
  /** `_razorpay_convert_inr_to_currency` (payment_transaction.py:182-197). */
  readonly convertInrToCurrency: (amountInr: number) => number;
}

/**
 * `_razorpay_get_mandate_max_amount` (payment_transaction.py:164-180): the
 * payment method cap converted from INR, lowered to min(cap, max(1.5*amount,
 * 5*MRR)) when the mandate has both an amount and a monthly recurring revenue.
 */
export function getMandateMaxAmount(input: MandateMaxAmountInput): number {
  const paymentMethodMax = input.convertInrToCurrency(mandateMaxAmountInr(input.paymentMethodCode));
  const { amount, MRR } = input.mandateValues;
  if ('amount' in input.mandateValues && 'MRR' in input.mandateValues) {
    return Math.min(paymentMethodMax, Math.max(amount * 1.5, MRR * 5));
  }
  return paymentMethodMax;
}

export interface LimitWarningInput {
  readonly amount: number;
  readonly providerCode: string;
  readonly mandateMaxAmount: number;
  readonly currencySymbol: string;
}

// Python's str(float): an integral float keeps its trailing '.0'.
function pythonFloatStr(value: number): string {
  return Number.isInteger(value) ? `${value}.0` : String(value);
}

/**
 * `_razorpay_get_limit_exceed_warning` (payment_token.py:12-53): '' when there
 * is no amount, the provider is not Razorpay, or the amount fits; otherwise the
 * English message with the cap rounded HALF-UP to a whole unit.
 */
export function limitExceedWarning(input: LimitWarningInput): string {
  if (!input.amount || input.providerCode !== 'razorpay') return '';
  if (input.amount > input.mandateMaxAmount) {
    const maxAmount = roundCurrency(input.mandateMaxAmount, 1);
    return (
      `You can not pay amounts greater than ${input.currencySymbol} ` +
      `${pythonFloatStr(maxAmount)} with this payment method`
    );
  }
  return '';
}
