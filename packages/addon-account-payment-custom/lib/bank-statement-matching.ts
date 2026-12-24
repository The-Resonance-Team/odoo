// account_payment_custom/models/account_bank_statement_line.py
// (Odoo 20 @ 67611077d3ee), _cron_confirm_wire_transfer_transactions (:23-61).
//
// The read_group, the statement-line search, grouped() and tx._record stay with
// the caller. This module decides which pending transactions have a matching
// statement line.

import { compareCurrencyAmounts } from '@odoo/pkg-currency';

/** A pending custom wire transfer payment.transaction and the fields read. */
export interface WireTransferTransaction {
  readonly id: bigint;
  readonly companyId: bigint;
  readonly reference: string;
  /** `tx.partner_id.id`; null when empty. */
  readonly partnerId: bigint | null;
  /** `tx.partner_id.commercial_partner_id.id`; null when empty. */
  readonly commercialPartnerId: bigint | null;
  /** `tx.partner_id.commercial_partner_id.name`; null when Odoo False. */
  readonly commercialPartnerName: string | null;
  /** `tx.currency_id.id`; null is an empty recordset (Odoo False). */
  readonly currencyId: bigint | null;
  /** `tx.currency_id.rounding`, for compare_amounts. */
  readonly currencyRounding: number;
  readonly amount: number;
}

/** An account.bank.statement.line and the fields read. */
export interface BankStatementLine {
  readonly id: bigint;
  readonly companyId: bigint;
  /** `line.payment_ref`; null when Odoo False. */
  readonly paymentRef: string | null;
  /** `line.partner_id.id`; null when empty. */
  readonly partnerId: bigint | null;
  /** `line.partner_name`; null when Odoo False. */
  readonly partnerName: string | null;
  /** `line.currency_id.id`; null is an empty recordset (Odoo False). */
  readonly currencyId: bigint | null;
  readonly amount: number;
}

/** One transaction the cron would `_record` as done, with the lines that matched. */
export interface WireTransferMatch {
  readonly transactionId: bigint;
  readonly statementLineIds: readonly bigint[];
}

/**
 * The partner condition (:51-56): the line's partner is the transaction's
 * commercial partner, or, when the line has no partner, its free-text
 * partner_name equals the commercial partner name. Empty recordset equality is
 * kept: two nulls match, like Odoo's `empty == empty` being True.
 */
export function partnerMatches(
  line: Pick<BankStatementLine, 'partnerId' | 'partnerName'>,
  transaction: Pick<WireTransferTransaction, 'commercialPartnerId' | 'commercialPartnerName'>,
): boolean {
  return (
    line.partnerId === transaction.commercialPartnerId ||
    (line.partnerId === null && line.partnerName === transaction.commercialPartnerName)
  );
}

/**
 * One line against one transaction: same company (the search domain :40-43),
 * the same payment reference (lines_by_ref.get(tx.reference)), the partner
 * condition, the same currency recordset and compare_amounts equal (:57-58).
 */
export function statementLineMatchesTransaction(
  line: BankStatementLine,
  transaction: WireTransferTransaction,
): boolean {
  return (
    line.companyId === transaction.companyId &&
    line.paymentRef === transaction.reference &&
    partnerMatches(line, transaction) &&
    line.currencyId === transaction.currencyId &&
    compareCurrencyAmounts(line.amount, transaction.amount, transaction.currencyRounding) === 0
  );
}

/**
 * _cron_confirm_wire_transfer_transactions (:39-61): for each transaction, the
 * lines of its company with its reference, and the transaction is recorded
 * when any of them matches. Returns one entry per confirmed transaction, in
 * input order.
 */
export function matchWireTransferTransactions(
  transactions: readonly WireTransferTransaction[],
  statementLines: readonly BankStatementLine[],
): WireTransferMatch[] {
  const matches: WireTransferMatch[] = [];
  for (const transaction of transactions) {
    const matching = statementLines.filter((line) =>
      statementLineMatchesTransaction(line, transaction),
    );
    if (matching.length > 0) {
      matches.push({
        transactionId: transaction.id,
        statementLineIds: matching.map((line) => line.id),
      });
    }
  }
  return matches;
}
