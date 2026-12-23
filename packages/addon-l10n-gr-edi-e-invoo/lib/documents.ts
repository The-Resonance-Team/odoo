/**
 * Move and document state decisions extended by the e-invoo provider.
 *
 * Odoo 20 `l10n_gr_edi_e_invoo/models/account_move.py` and
 * `models/l10n_gr_edi_document.py`, on top of `l10n_gr_edi`.
 */

/** A `l10n_gr_edi.document` state, including the e-invoo pending state. */
export type MydataDocumentState =
  | 'invoice_pending'
  | 'invoice_sent'
  | 'invoice_error'
  | 'bill_fetched'
  | 'bill_sent'
  | 'bill_error';

/** A move's `l10n_gr_edi_state`: a document state or unset. */
export type MydataMoveState = MydataDocumentState | false;

/** Document fields the e-invoo computes read. */
export interface DocumentSnapshot {
  id: number;
  /** Odoo datetime string, `YYYY-MM-DD HH:MM:SS` (UTC). */
  datetime: string;
  state: MydataDocumentState;
  mydataMark?: string | null;
  mydataClsMark?: string | null;
  attachmentId?: number | null;
}

/**
 * Odoo recordset order of `l10n_gr_edi.document`:
 * `_order = 'datetime DESC, id DESC'`
 * (`l10n_gr_edi/models/l10n_gr_edi_document.py:74`).
 */
export function compareDocuments(left: DocumentSnapshot, right: DocumentSnapshot): number {
  if (left.datetime !== right.datetime) {
    return left.datetime < right.datetime ? 1 : -1;
  }
  return right.id - left.id;
}

/** States the e-invoo compute looks at (account_move.py:35-42). */
const SUBMITTED_STATES: readonly MydataDocumentState[] = [
  'invoice_pending',
  'invoice_sent',
  'bill_fetched',
  'bill_sent',
];

/** Values the e-invoo extension writes over the parent compute. */
export interface PendingDocumentValues {
  state: 'invoice_pending';
  mydata_mark: string | null;
  mydata_cls_mark: string | null;
  attachment_id: number | null;
}

/**
 * Values to write on a move whose first submitted document is pending.
 *
 * Odoo 20 `account_move.py:31-47` (extension of
 * `_compute_from_l10n_gr_edi_document_ids`): after the parent compute
 * (`l10n_gr_edi/models/account_move.py:114-127`) sets the state from sent
 * documents, the extension takes the first document in recordset order among
 * the four submitted states and, only when it is `invoice_pending`, replaces
 * the state, myDATA mark, classification mark and attachment. Returns `null`
 * when the extension writes nothing.
 */
export function pendingDocumentValues(
  documents: readonly DocumentSnapshot[],
): PendingDocumentValues | null {
  const document = documents
    .filter((candidate) => SUBMITTED_STATES.includes(candidate.state))
    .slice()
    .sort(compareDocuments)[0];
  if (!document || document.state !== 'invoice_pending') {
    return null;
  }
  return {
    state: 'invoice_pending',
    mydata_mark: document.mydataMark ?? null,
    mydata_cls_mark: document.mydataClsMark ?? null,
    attachment_id: document.attachmentId ?? null,
  };
}

/**
 * Forced reset-to-draft button value, or `null` to keep the inherited one.
 *
 * Odoo 20 `account_move.py:49-55` (`_compute_show_reset_to_draft_button`):
 * an `invoice_pending` move cannot be reset.
 */
export function showResetToDraftOverride(state: MydataMoveState): false | null {
  return state === 'invoice_pending' ? false : null;
}

/**
 * Why a move cannot be reset to draft, or `null`.
 *
 * Odoo 20 `account_move.py:57-65` (`_check_draftable`): raises a
 * `UserError` when any move is `invoice_pending` or `invoice_sent`. The
 * English source message is returned here instead of raising.
 */
export function draftableError(state: MydataMoveState): string | null {
  return state === 'invoice_pending' || state === 'invoice_sent'
    ? 'You cannot reset this invoice to draft.'
    : null;
}

/**
 * Send-invoices flag for a pending move, or `null` to keep the inherited one.
 *
 * Odoo 20 `account_move.py:67-72` (`_compute_l10n_gr_edi_enable_fields`):
 * only for `invoice_pending`, the flag is set to `eligible and is_sale`,
 * where eligibility is `_l10n_gr_edi_eligible_for_mydata()` and the sale check
 * includes receipts.
 */
export function enableSendInvoicesOverride(input: {
  state: MydataMoveState;
  eligible: boolean;
  isSale: boolean;
}): boolean | null {
  if (input.state !== 'invoice_pending') {
    return null;
  }
  return input.eligible && input.isSale;
}
