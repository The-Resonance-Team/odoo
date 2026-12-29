// Pure port of account_payment_interco/account.move._interco_filter_moves and
// the clearing-payment selection in _post.
//
// Source: odoo-old/addons/account_payment_interco/models/account_move.py
// (Odoo 20 @ 67611077d3ee), lines 9-39. Recordsets, transaction relations and
// posting are the caller's; these functions decide which moves need clearing.

import { isInboundMoveType, isInvoiceMoveType, isOutboundMoveType } from './move-types';

/** The intercompany accounts a company configures (res.company fields). */
export interface IntercoCompanyFacts {
  readonly id: number;
  readonly clearingJournalId: number | null;
  readonly payableId: number | null;
  readonly receivableId: number | null;
}

/** One `payment.transaction.payment_id` of the move. */
export interface IntercoPaymentFacts {
  readonly state: string;
  readonly company: IntercoCompanyFacts;
}

export interface IntercoMoveFacts {
  readonly moveType: string;
  readonly paymentState: string;
  readonly company: IntercoCompanyFacts;
  readonly payments: readonly IntercoPaymentFacts[];
}

const PENDING_PAYMENT_STATES: readonly string[] = ['not_paid', 'partial', 'in_payment'];
const CLEARABLE_PAYMENT_STATES: readonly string[] = ['in_process', 'paid'];

/**
 * `_interco_filter_moves` (account_move.py:9-30): an invoice waiting for an
 * intercompany payment, with the accounts both companies need for it.
 */
export function isIntercoMove(facts: IntercoMoveFacts): boolean {
  const { company, payments } = facts;
  return (
    isInvoiceMoveType(facts.moveType) &&
    PENDING_PAYMENT_STATES.includes(facts.paymentState) &&
    company.clearingJournalId !== null &&
    payments.length > 0 &&
    // `m.company_id not in m.transaction_ids.payment_id.company_id` is false
    // as soon as any payment shares the move's company.
    !payments.some((payment) => payment.company.id === company.id) &&
    ((isInboundMoveType(facts.moveType) &&
      company.receivableId !== null &&
      payments.some((payment) => payment.company.payableId !== null)) ||
      (isOutboundMoveType(facts.moveType) &&
        company.payableId !== null &&
        payments.some((payment) => payment.company.receivableId !== null))) &&
    payments.some(
      (payment) =>
        CLEARABLE_PAYMENT_STATES.includes(payment.state) &&
        payment.company.id !== company.id &&
        payment.company.clearingJournalId !== null,
    )
  );
}

/** One `account.move.transaction_ids` entry. */
export interface PaymentTransactionFacts {
  readonly state: string;
  readonly paymentId: number | null;
}

/**
 * `_post` (account_move.py:37-38): only authorized or done transactions
 * contribute, and a payment shared by several transactions is cleared once.
 */
export function selectClearingPaymentIds(
  transactions: readonly PaymentTransactionFacts[],
): number[] {
  const paymentIds: number[] = [];
  for (const transaction of transactions) {
    if (
      transaction.paymentId !== null &&
      ['authorized', 'done'].includes(transaction.state) &&
      !paymentIds.includes(transaction.paymentId)
    ) {
      paymentIds.push(transaction.paymentId);
    }
  }
  return paymentIds;
}
