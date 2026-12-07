// Pure ports of the account.payment amount computes (Wave 2 payments slice).
// Sources: odoo-old/addons/account/models/account_payment.py
//   _compute_amount_company_currency_signed :583-594
//   _compute_amount_signed                 :597-602

import { convert } from '@odoo/pkg-currency';

import type { CalendarDate } from './calendar-date';
import type { RateRow } from '@odoo/pkg-currency';

export interface PaymentAmountSignedInput {
  readonly amount: number;
  readonly paymentType: string;
}

/**
 * _compute_amount_signed (account_payment.py:597-602): the amount is negated
 * for an outbound payment and unchanged otherwise.
 */
export function computePaymentAmountSigned(input: PaymentAmountSignedInput): number {
  return input.paymentType === 'outbound' ? -input.amount : input.amount;
}

export interface PaymentAmountCompanyCurrencySignedInput {
  readonly hasMove: boolean;
  /** `_seek_for_lines()[0].mapped('balance')`: the liquidity lines' balances. */
  readonly liquidityBalances: readonly number[];
  readonly amountSigned: number;
  /** `payment.currency_id`; null falls back to the company currency, like Odoo's `self or to_currency`. */
  readonly currencyId: bigint | null;
  readonly companyCurrencyId: bigint;
  readonly date: CalendarDate;
  readonly currencyRates: readonly RateRow[];
  readonly rootCompanyId: bigint;
  /** `company_currency_id.rounding`. */
  readonly companyCurrencyRounding: number;
}

/**
 * _compute_amount_company_currency_signed (account_payment.py:583-594): with a
 * move, the sum of the liquidity lines' company-currency balances; otherwise
 * the signed amount converted to the company currency at the payment date.
 * The liquidity/counterpart split (_seek_for_lines) is a separate helper and
 * stays with the caller.
 */
export function computePaymentAmountCompanyCurrencySigned(
  input: PaymentAmountCompanyCurrencySignedInput,
): number {
  if (input.hasMove) {
    return input.liquidityBalances.reduce((sum, balance) => sum + balance, 0);
  }
  return convert(
    input.amountSigned,
    input.currencyId ?? input.companyCurrencyId,
    input.companyCurrencyId,
    input.currencyRates,
    input.rootCompanyId,
    input.date,
    input.companyCurrencyRounding,
  );
}
