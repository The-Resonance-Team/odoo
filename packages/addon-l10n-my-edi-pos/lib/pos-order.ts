// Pure PoS order state decisions for the MyInvois export.
// Source: odoo-old/addons/l10n_my_edi_pos/models/pos_order.py
// Recordsets, stored computes and the ORM stay in the caller; these helpers
// decide the same field values from plain snapshots.

import {
  getActiveDocument,
  type DocumentStateLike,
  type MyInvoisState,
} from '@odoo/addon-l10n-my-edi';

/** `l10n_my_edi_state` selection (pos_order.py:26-36). */
export const MYINVOIS_STATE_SELECTION = [
  ['in_progress', 'Validation In Progress'],
  ['valid', 'Valid'],
  ['rejected', 'Rejected'],
  ['invalid', 'Invalid'],
  ['cancelled', 'Cancelled'],
] as const;

/**
 * The `l10n_my_edi_state` field mapping (pos_order.py:21-39): a stored compute
 * depending on the consolidated documents and the account move, restricted to
 * accounting invoice users.
 */
export const POS_MYINVOIS_STATE_FIELD = {
  name: 'l10n_my_edi_state',
  string: 'MyInvois State',
  help: 'State of this order on the MyInvois portal.',
  selection: MYINVOIS_STATE_SELECTION,
  compute: '_compute_l10n_my_edi_state',
  store: true,
  groups: 'account.group_account_invoice',
} as const;

/**
 * The many2many mapping of `consolidated_invoice_ids` (pos_order.py:15-24),
 * mirrored on `myinvois.document.pos_order_ids` (myinvois_document_pos.py:36-42)
 * with the columns reversed.
 */
export const POS_CONSOLIDATED_INVOICE_RELATION = {
  comodelName: 'myinvois.document',
  relation: 'myinvois_document_pos_order_rel',
  orderColumn: 'order_id',
  documentColumn: 'document_id',
  groups: 'account.group_account_invoice',
} as const;

/** The states for which a submission is considered sent (pos_order.py:76-78, 106-107). */
export const SUBMITTED_MYINVOIS_STATES: ReadonlySet<MyInvoisState> = new Set([
  'in_progress',
  'valid',
  'rejected',
]);

/** Whether a submission state counts as sent, mirroring `state in ["in_progress", "valid", "rejected"]`. */
export function isSubmittedState(state: MyInvoisState | null | undefined): boolean {
  return state != null && SUBMITTED_MYINVOIS_STATES.has(state);
}

export interface ActiveDocumentState {
  readonly myinvoisState?: MyInvoisState | null;
}

/**
 * `_compute_l10n_my_edi_state` (pos_order.py:41-48): the state of the active
 * consolidated invoice when there is one (including in-progress documents),
 * otherwise the state of the order's account move.
 */
export function computePosEdiState(input: {
  readonly activeConsolidatedInvoice: ActiveDocumentState | null;
  readonly accountMoveState?: MyInvoisState | null;
}): MyInvoisState | null {
  if (input.activeConsolidatedInvoice) {
    return input.activeConsolidatedInvoice.myinvoisState ?? null;
  }
  return input.accountMoveState ?? null;
}

/**
 * `_get_active_consolidated_invoice` (pos_order.py:139-141): per order, the
 * active document of its consolidated invoices, unioned. `union` keeps the
 * first occurrence, and `documentsPerOrder` keeps each recordset's model order
 * (issuance date desc, id desc).
 */
export function activeConsolidatedInvoice<T extends DocumentStateLike & { readonly id: number }>(
  documentsPerOrder: readonly (readonly T[])[],
  includingInProgress = false,
): T[] {
  const union: T[] = [];
  const seen = new Set<number>();
  for (const documents of documentsPerOrder) {
    const active = getActiveDocument(documents, includingInProgress);
    if (active && !seen.has(active.id)) {
      seen.add(active.id);
      union.push(active);
    }
  }
  return union;
}

/** `_compute_linked_order_count` (myinvois_document_pos.py:57-59): `len(pos_order_ids)`. */
export function linkedOrderCount(orderIds: readonly unknown[]): number {
  return orderIds.length;
}

function utcDate(date: Date): string {
  return date.toISOString().slice(0, 10);
}

/**
 * `_compute_pos_order_date_range` (myinvois_document_pos.py:61-69): the range
 * is written "first to latest" where the first order is the last of the
 * (reverse chronological) recordset and the latest is its first. Empty
 * documents keep Odoo's Char `False`, mapped to null.
 */
export function posOrderDateRange(dateOrders: readonly Date[]): string | null {
  if (dateOrders.length === 0) {
    return null;
  }
  const firstOrder = dateOrders[dateOrders.length - 1];
  const latestOrder = dateOrders[0];
  return `${utcDate(firstOrder)} to ${utcDate(latestOrder)}`;
}
