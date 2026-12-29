// Pure port of the arithmetic in account_payment_interco/account.move._check_interco_clearing.
//
// Source: odoo-old/addons/account_payment_interco/models/account_move.py:44-112
// (Odoo 20 @ 67611077d3ee). Move creation, posting and reconciliation stay with
// the caller; the currency primitives are @odoo/pkg-currency.

import { compareCurrencyAmounts, convertUnrounded, roundCurrency } from '@odoo/pkg-currency';
import type { RateRow } from '@odoo/pkg-currency';

import type { IntercoCompanyFacts } from './interco-filter';

export interface PaymentLineAmounts {
  readonly balance: number;
  readonly amountCurrency: number;
}

export interface ClearingAmounts {
  readonly clearingBalance: number;
  readonly clearingAmountCurrency: number;
}

/**
 * :53-54: the counterpart lines' sums, negated: the payment side of the
 * clearing entry.
 */
export function computeClearingAmounts(
  counterpartLines: readonly PaymentLineAmounts[],
): ClearingAmounts {
  let balance = 0;
  let amountCurrency = 0;
  for (const line of counterpartLines) {
    balance += line.balance;
    amountCurrency += line.amountCurrency;
  }
  return { clearingBalance: -balance, clearingAmountCurrency: -amountCurrency };
}

export interface IntercoClearingPayment {
  readonly currencyId: bigint;
  readonly counterpartLines: readonly PaymentLineAmounts[];
}

export interface IntercoConversionContext {
  readonly invoiceCurrencyId: bigint;
  /** The invoice company's root company, for rate selection. */
  readonly rootCompanyId: bigint;
  readonly rates: readonly RateRow[];
  /** `self.date`. */
  readonly date: string;
}

/**
 * :55-57: what was actually paid, in the invoice currency and unrounded
 * (`_convert(..., round=False)`), summed over payments that have counterpart
 * lines.
 */
export function computeIntercoPaidTotal(
  payments: readonly IntercoClearingPayment[],
  context: IntercoConversionContext,
): number {
  let totalPaid = 0;
  for (const payment of payments) {
    if (payment.counterpartLines.length === 0) continue;
    const { clearingAmountCurrency } = computeClearingAmounts(payment.counterpartLines);
    totalPaid += Math.abs(
      convertUnrounded(
        clearingAmountCurrency,
        payment.currencyId,
        context.invoiceCurrencyId,
        context.rates,
        context.rootCompanyId,
        context.date,
      ),
    );
  }
  return totalPaid;
}

export interface SettlementBalanceInput {
  readonly totalPaid: number;
  readonly amountTotal: number;
  readonly totalInvoiceBalance: number;
  /** `self.currency_id.rounding` for compare_amounts. */
  readonly invoiceRounding: number;
  /** `self.company_id.currency_id.rounding` for round. */
  readonly companyRounding: number;
}

/**
 * :100-106: settle the whole document when the paid amount covers it (a
 * conversion rounding difference must not leave a residual), otherwise settle
 * the paid proportion of the invoice balance, keeping its sign.
 */
export function computeSettlementBalance(input: SettlementBalanceInput): number {
  if (compareCurrencyAmounts(input.totalPaid, input.amountTotal, input.invoiceRounding) >= 0) {
    return -input.totalInvoiceBalance;
  }
  const settled = roundCurrency(
    (Math.abs(input.totalInvoiceBalance) * input.totalPaid) / input.amountTotal,
    input.companyRounding,
  );
  return -copysign(settled, input.totalInvoiceBalance);
}

/** Python `math.copysign`, including the negative-zero sign. */
function copysign(magnitude: number, sign: number): number {
  return sign < 0 || Object.is(sign, -0) ? -Math.abs(magnitude) : Math.abs(magnitude);
}

export interface InvoiceLineFacts {
  readonly accountId: number | null;
  readonly accountType: string;
  readonly balance: number;
}

export interface InvoiceLinesSummary {
  readonly accountId: number | null;
  readonly totalBalance: number;
}

const RECONCILABLE_ACCOUNT_TYPES: readonly string[] = ['asset_receivable', 'liability_payable'];

/**
 * :92-94: the receivable/payable lines of the invoice, the first account and
 * their summed balance.
 */
export function summarizeInvoiceLines(lines: readonly InvoiceLineFacts[]): InvoiceLinesSummary {
  const invoiceLines = lines.filter((line) =>
    RECONCILABLE_ACCOUNT_TYPES.includes(line.accountType),
  );
  return {
    accountId: invoiceLines[0]?.accountId ?? null,
    totalBalance: invoiceLines.reduce((sum, line) => sum + line.balance, 0),
  };
}

/**
 * :59-63: on a sale the other company clears through its payable account, on
 * a purchase through its receivable account.
 */
export function selectOtherIntercoAccount(
  isSale: boolean,
  company: IntercoCompanyFacts,
): number | null {
  return isSale ? company.payableId : company.receivableId;
}

/**
 * :108-112: the move's own company clears a sale through its receivable
 * account and a purchase through its payable account.
 */
export function selectSelfIntercoAccount(
  isSale: boolean,
  company: IntercoCompanyFacts,
): number | null {
  return isSale ? company.receivableId : company.payableId;
}
