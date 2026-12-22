// Operation ordering and position decisions of Odoo 20 `l10n_latam_check`.
// Source: odoo-old/addons/l10n_latam_check/models/l10n_latam_check.py.

import type { JournalType, PaymentState, PaymentType } from './types';

/** One payment of a check as `_get_operations` reads and sorts it (l10n_latam_check.py:185-198). */
export interface CheckOperation {
  /** `payment.id`. */
  readonly id: bigint;
  /** `payment._origin.id`, the last sort key. */
  readonly originId: bigint;
  readonly paymentType: PaymentType | string | null;
  readonly state: PaymentState | string;
  /** `payment.date` as YYYY-MM-DD; null is Odoo False. */
  readonly date: string | null;
  readonly journalId: bigint | null;
  readonly companyId: bigint | null;
  /** `payment.move_id.create_date` as a sortable timestamp; null when there is no move. */
  readonly moveCreateDate: string | null;
  /** `payment.write_date` as a sortable timestamp, the fallback sort key. */
  readonly writeDate: string | null;
  /** `payment.display_name`. */
  readonly displayName: string;
}

/** `_get_operations`' filter (l10n_latam_check.py:188-192): draft and canceled payments are not operations. */
export function isConfirmedCheckOperation(state: string | null): boolean {
  return state !== 'draft' && state !== 'canceled';
}

function compareKeys(left: string | null, right: string | null): number {
  if (left === right) return 0;
  // Odoo sorts Python values; a missing key never sorts next to a set one in
  // practice (payment.date and the move timestamps are required there).
  if (left === null) return -1;
  if (right === null) return 1;
  return left < right ? -1 : 1;
}

function compareOperations(left: CheckOperation, right: CheckOperation): number {
  const byDate = compareKeys(left.date, right.date);
  if (byDate !== 0) return byDate;
  // `payment.move_id.create_date or payment.write_date` (l10n_latam_check.py:196).
  const byStamp = compareKeys(
    left.moveCreateDate ?? left.writeDate,
    right.moveCreateDate ?? right.writeDate,
  );
  if (byStamp !== 0) return byStamp;
  if (left.originId === right.originId) return 0;
  return left.originId < right.originId ? -1 : 1;
}

/**
 * `_get_operations` (l10n_latam_check.py:185-198): the confirmed operations of
 * a check, from the oldest to the most recent, sorted by payment date, then by
 * the move's creation date (the write date without a move), then by id. The
 * input is `payment_id + operation_ids`; like the recordset union, duplicate
 * ids keep their first occurrence.
 */
export function getCheckOperations(operations: readonly CheckOperation[]): CheckOperation[] {
  return operations
    .filter((operation) => isConfirmedCheckOperation(operation.state))
    .sort(compareOperations);
}

/**
 * `_get_last_operation` (l10n_latam_check.py:200-201): the most recent
 * confirmed operation, or null when the check has none.
 */
export function getLastOperation(operations: readonly CheckOperation[]): CheckOperation | null {
  return getCheckOperations(operations).at(-1) ?? null;
}

/**
 * `_compute_on_hand` (l10n_latam_check.py:88-95): a check is on hand while its
 * current journal is a cash journal. A missing journal is Odoo's empty
 * recordset and answers false.
 */
export function computeOnHand(currentJournalType: JournalType | string | null): boolean {
  return currentJournalType === 'cash';
}

/**
 * `_compute_current_journal` (l10n_latam_check.py:103-114): the journal of the
 * last operation when that operation was an inbound one; otherwise no journal
 * (the check left the company or was delivered).
 */
export function computeCurrentJournalId(operations: readonly CheckOperation[]): bigint | null {
  const lastOperation = getLastOperation(operations);
  return lastOperation && lastOperation.paymentType === 'inbound' ? lastOperation.journalId : null;
}

/**
 * `_compute_company_id` (l10n_latam_check.py:203-208): the check belongs to the
 * company of its last operation, falling back on the payment company. Odoo's
 * `or` treats an unset company id as falsy.
 */
export function computeCompanyId(
  operations: readonly CheckOperation[],
  paymentCompanyId: bigint | null,
): bigint | null {
  const lastOperation = getLastOperation(operations);
  return lastOperation?.companyId || paymentCompanyId;
}

export interface CheckOperationsActionInput {
  /** `operation_ids + payment_id` before filtering (l10n_latam_check.py:219). */
  readonly operations: readonly { readonly id: bigint; readonly state: string }[];
  /** `env.ref('l10n_latam_check.view_account_third_party_check_operations_tree').id`. */
  readonly listViewId: bigint | null;
}

export interface CheckOperationsAction {
  readonly name: 'Check Operations';
  readonly type: 'ir.actions.act_window';
  readonly resModel: 'account.payment';
  readonly views: readonly (readonly [bigint | null, 'list' | 'form'])[];
  readonly context: { readonly create: false };
  readonly domain: readonly (readonly [string, string, readonly bigint[]])[];
}

/**
 * `button_open_check_operations` (l10n_latam_check.py:214-231): the window
 * action on the confirmed operations. The English source string is used
 * because `_()` translations are not ported.
 */
export function checkOperationsAction(input: CheckOperationsActionInput): CheckOperationsAction {
  const ids = input.operations
    .filter((operation) => isConfirmedCheckOperation(operation.state))
    .map((operation) => operation.id);
  return {
    name: 'Check Operations',
    type: 'ir.actions.act_window',
    resModel: 'account.payment',
    views: [
      [input.listViewId, 'list'],
      [null, 'form'],
    ],
    context: { create: false },
    domain: [['id', 'in', ids]],
  };
}
