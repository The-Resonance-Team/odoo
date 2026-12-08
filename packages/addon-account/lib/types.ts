// Shared Odoo 20 selections for the account master-data ports.
// Source: odoo-old/addons/account/models/account_account.py and
// odoo-old/addons/account/models/account_journal.py.

/** The `account.account.account_type` selection (account_account.py fields). */
export type AccountType =
  | 'asset_receivable'
  | 'asset_cash'
  | 'asset_current'
  | 'asset_non_current'
  | 'asset_prepayments'
  | 'asset_fixed'
  | 'liability_payable'
  | 'liability_credit_card'
  | 'liability_current'
  | 'liability_non_current'
  | 'equity'
  | 'equity_unaffected'
  | 'equity_retained'
  | 'income'
  | 'income_other'
  | 'expense'
  | 'expense_other'
  | 'expense_depreciation'
  | 'expense_direct_cost'
  | 'off_balance';

/** The `account.journal.type` selection (account_journal.py fields). */
export type JournalType = 'sale' | 'purchase' | 'cash' | 'bank' | 'credit' | 'general';

/** The `account.move.state` selection (account_move.py fields). */
export type MoveState = 'draft' | 'posted' | 'cancel';

/** The `account.move.move_type` selection (account_move.py:151-164). */
export type MoveType =
  | 'entry'
  | 'out_invoice'
  | 'out_refund'
  | 'in_invoice'
  | 'in_refund'
  | 'out_receipt'
  | 'in_receipt';

/** The `account.payment.method.payment_type` selection used by payment method lines. */
export type PaymentType = 'inbound' | 'outbound';

/** The `account.payment.state` selection (account_payment.py fields). */
export type PaymentState = 'draft' | 'paid' | 'reconciled' | 'canceled' | 'rejected';

/** The values returned by `_deduce_sequence_number_reset` (sequence_mixin.py:194-232). */
export type SequenceNumberReset = 'year_range_month' | 'month' | 'year_range' | 'year' | 'never';
