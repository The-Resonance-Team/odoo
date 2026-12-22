// Pure E-Factura state decisions of Odoo 20's l10n_ro_edi.
// Source: odoo-old/addons/l10n_ro_edi/models/account_move.py
//   _compute_l10n_ro_edi_state          :50-54
//   _compute_show_reset_to_draft_button :57-67
// and odoo-old/addons/l10n_ro_edi/models/ciusro_document.py
//   _order                            :7
//   _compute_show_fetch_status_button :35-37
//
// The document relation and the stored/computed fields are the caller's.

import type { RoEdiDocumentState, RoEdiState } from './constants';

export interface RoEdiDocumentRef {
  readonly id: number;
  /** ISO datetime; Odoo sorts 'datetime DESC, id DESC'. */
  readonly datetime: string;
  readonly state: RoEdiDocumentState;
}

/**
 * _compute_l10n_ro_edi_state (account_move.py:50-54): the move state is the
 * state of its last document, ordered by the document _order
 * 'datetime DESC, id DESC' (ciusro_document.py:7).
 */
export function computeRoEdiState(
  documents: readonly RoEdiDocumentRef[],
): RoEdiDocumentState | false {
  const sorted = [...documents].sort(
    (left, right) => right.datetime.localeCompare(left.datetime) || right.id - left.id,
  );
  return sorted[0]?.state ?? false;
}

export interface ResetToDraftInput {
  readonly moveType: string;
  readonly ediState?: RoEdiState | string | false | null;
  readonly showResetToDraftButton: boolean;
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:57-67): a sale document
 * that is sent or validated can no longer be reset to draft. The base compute
 * is the caller's, passed in; this override only clears the flag.
 */
export function computeShowResetToDraftButton(input: ResetToDraftInput): boolean {
  if (
    ['out_invoice', 'out_refund'].includes(input.moveType) &&
    ['invoice_sent', 'invoice_validated'].includes(input.ediState || '')
  ) {
    return false;
  }
  return input.showResetToDraftButton;
}

export interface FetchStatusInput {
  readonly documentState?: RoEdiDocumentState | string | false | null;
  readonly moveState?: RoEdiState | string | false | null;
}

/**
 * _compute_show_fetch_status_button (ciusro_document.py:35-37): the button
 * shows while both the document and its invoice are waiting for the SPV.
 */
export function computeShowFetchStatusButton(input: FetchStatusInput): boolean {
  return input.documentState === 'invoice_sent' && input.moveState === 'invoice_sent';
}
