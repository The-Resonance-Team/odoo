/**
 * Payment and disbursement-voucher aggregation, pure.
 *
 * Source: l10n_ph/models/account_payment.py:9-52. Odoo rounds with
 * company_id.currency_id.round; the caller passes that currency rounding
 * (res.currency.rounding, e.g. 0.01) and pkg-currency applies Odoo's
 * float_round HALF-UP.
 */
import { roundCurrency } from '@odoo/pkg-currency';

/** One account.move.line as the aggregation reads it. */
export interface PhPaymentLine {
  readonly account_id: number;
  readonly move_name: string;
  readonly debit: number;
  readonly credit: number;
}

export interface PhAggregatedBillLine {
  readonly account_id: number;
  readonly move_name: string;
  readonly debit: number;
  readonly credit: number;
}

/** Odoo's dict shape: lines plus rounded debit/credit totals. */
export interface PhPaymentTotals<Line> {
  readonly lines: readonly Line[];
  readonly total_debit: number;
  readonly total_credit: number;
}

interface MutableLine {
  account_id: number;
  move_name: string;
  debit: number;
  credit: number;
}

/**
 * _get_aggregated_bill_lines_with_totals (account_payment.py:9-35): groups
 * reconciled bill lines by (account_id, move_name) in first-seen order and
 * rounds after every addition, so the result can differ from rounding the
 * plain sum once.
 */
export function aggregateBillLinesWithTotals(
  lines: readonly PhPaymentLine[],
  currencyRounding: number,
): PhPaymentTotals<PhAggregatedBillLine> {
  const aggregated = new Map<string, MutableLine>();
  let totalDebit = 0;
  let totalCredit = 0;

  for (const line of lines) {
    const key = JSON.stringify([line.account_id, line.move_name]);
    let row = aggregated.get(key);
    if (!row) {
      row = { account_id: line.account_id, move_name: line.move_name, debit: 0, credit: 0 };
      aggregated.set(key, row);
    }
    row.debit = roundCurrency(row.debit + line.debit, currencyRounding);
    row.credit = roundCurrency(row.credit + line.credit, currencyRounding);
    totalDebit = roundCurrency(totalDebit + line.debit, currencyRounding);
    totalCredit = roundCurrency(totalCredit + line.credit, currencyRounding);
  }

  return { lines: [...aggregated.values()], total_debit: totalDebit, total_credit: totalCredit };
}

/** The account.move a payment posts, as the journal-entry helper reads it. */
export interface PhPaymentMove {
  readonly move_type: string;
  readonly lines: readonly PhPaymentLine[];
}

/**
 * _get_payment_journal_entries_with_totals (account_payment.py:37-52): only a
 * posted entry move is broken down; anything else gives empty totals. The
 * debit and credit totals are each rounded once after summing.
 */
export function paymentJournalEntriesWithTotals(
  move: PhPaymentMove | null | undefined,
  currencyRounding: number,
): PhPaymentTotals<PhPaymentLine> {
  if (!move || move.move_type !== 'entry') {
    return { lines: [], total_debit: 0, total_credit: 0 };
  }
  const debit = move.lines.reduce((sum, line) => sum + line.debit, 0);
  const credit = move.lines.reduce((sum, line) => sum + line.credit, 0);
  return {
    lines: move.lines,
    total_debit: roundCurrency(debit, currencyRounding),
    total_credit: roundCurrency(credit, currencyRounding),
  };
}
