// Pure port of the totals part of Odoo 20 account.move._compute_amount.
// Source: odoo-old/addons/account/models/account_move.py:1210-1290.
// Only amount_untaxed, amount_tax, amount_total and their signed currency
// variants are ported. amount_residual and amount_residual_signed are out of
// scope: a draft reads tax_totals and a posted move reads the payment-term
// lines' residual, which belongs to the tax/payment slices.

import { computeDirectionSign, isInvoice } from './move-type';

export interface MoveLineAmount {
  /** debit - credit in company currency. */
  readonly balance: number;
  /** The same amount in the document currency. */
  readonly amountCurrency: number;
  readonly debit?: number;
  readonly displayType?: string | null;
  readonly taxRepartitionLineId?: bigint | null;
}

export interface MoveAmountInput {
  readonly moveType: string;
  readonly lines: readonly MoveLineAmount[];
}

export interface MoveAmountTotals {
  readonly amountUntaxed: number;
  readonly amountTax: number;
  readonly amountTotal: number;
  readonly amountUntaxedSigned: number;
  readonly amountUntaxedInCurrencySigned: number;
  readonly amountTaxSigned: number;
  readonly amountTotalSigned: number;
  readonly amountTotalInCurrencySigned: number;
}

const TAX_DISPLAY_TYPES = new Set(['tax', 'non_deductible_tax']);
const UNTAXED_DISPLAY_TYPES = new Set([
  'product',
  'rounding',
  'non_deductible_product',
  'non_deductible_product_total',
]);

/**
 * _compute_amount (account_move.py:1210-1290), totals only. Invoice lines are
 * split by display type (tax, untaxed product/rounding, payment term);
 * miscellaneous entries only count debit lines. The direction sign converts
 * balances into the document's sign convention.
 */
export function computeMoveAmounts(input: MoveAmountInput): MoveAmountTotals {
  let totalUntaxed = 0.0;
  let totalUntaxedCurrency = 0.0;
  let totalTax = 0.0;
  let totalTaxCurrency = 0.0;
  let total = 0.0;
  let totalCurrency = 0.0;
  const invoice = isInvoice(input.moveType, true);
  for (const line of input.lines) {
    if (invoice) {
      if (
        TAX_DISPLAY_TYPES.has(line.displayType ?? '') ||
        (line.displayType === 'rounding' && line.taxRepartitionLineId)
      ) {
        totalTax += line.balance;
        totalTaxCurrency += line.amountCurrency;
        total += line.balance;
        totalCurrency += line.amountCurrency;
      } else if (UNTAXED_DISPLAY_TYPES.has(line.displayType ?? '')) {
        totalUntaxed += line.balance;
        totalUntaxedCurrency += line.amountCurrency;
        total += line.balance;
        totalCurrency += line.amountCurrency;
      }
    } else if (line.debit) {
      total += line.balance;
      totalCurrency += line.amountCurrency;
    }
  }
  const sign = computeDirectionSign(input.moveType);
  const amountTotal = sign * totalCurrency;
  return {
    amountUntaxed: sign * totalUntaxedCurrency,
    amountTax: sign * totalTaxCurrency,
    amountTotal,
    amountUntaxedSigned: -totalUntaxed,
    amountUntaxedInCurrencySigned: -totalUntaxedCurrency,
    amountTaxSigned: -totalTax,
    amountTotalSigned: input.moveType === 'entry' ? Math.abs(total) : -total,
    amountTotalInCurrencySigned:
      input.moveType === 'entry' ? Math.abs(amountTotal) : -(sign * amountTotal),
  };
}
