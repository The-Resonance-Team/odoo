// Pure port of the SInvoice state decisions of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   _compute_show_reset_to_draft_button   :139-143
//   _compute_l10n_vn_edi_invoice_state     :145-156
//   _post                                 :336-352
//   _l10n_vn_edi_is_sent                   :667-671
// (Odoo 20 @ 67611077d3ee).
// The functions take plain values: no recordset, ORM, database or access.

/** The l10n_vn_edi_invoice_state selection (account_move.py:18-31). */
export const INVOICE_STATES = [
  { value: 'ready_to_send', label: 'Ready to send' },
  { value: 'sent', label: 'Sent' },
  { value: 'payment_state_to_update', label: 'Payment status to update' },
  { value: 'adjusted', label: 'Adjusted' },
  { value: 'replaced', label: 'Replaced' },
] as const;

export type InvoiceState =
  | 'ready_to_send'
  | 'sent'
  | 'payment_state_to_update'
  | 'adjusted'
  | 'replaced'
  | false
  | null;

/** The states Odoo considers as sent to SInvoice. */
export const SENT_INVOICE_STATES: ReadonlySet<string> = new Set([
  'sent',
  'payment_state_to_update',
  'adjusted',
  'replaced',
]);

/**
 * _l10n_vn_edi_is_sent (account_move.py:667-671): true once the invoice has
 * been sent, including the later payment-status, adjusted and replaced states.
 */
export function isInvoiceSent(state: InvoiceState): boolean {
  return state !== false && state !== null && SENT_INVOICE_STATES.has(state);
}

/**
 * _compute_l10n_vn_edi_invoice_state (account_move.py:145-156): a Vietnamese
 * sent invoice moves to 'payment_state_to_update' whenever the compute runs;
 * every other invoice keeps its state. Odoo's else branch reassigns the value.
 */
export function computeInvoiceState(input: {
  readonly countryCode: string | null;
  readonly state: InvoiceState;
}): InvoiceState {
  if (input.countryCode === 'VN' && input.state === 'sent') {
    return 'payment_state_to_update';
  }
  return input.state;
}

/**
 * _post (account_move.py:336-352): after posting, a Vietnamese sale document
 * that was not sent yet is tagged ready to send. Returns null when no tag
 * applies.
 */
export function postedInvoiceState(input: {
  readonly countryCode: string | null;
  readonly isSaleDocument: boolean;
  readonly isSent: boolean;
}): 'ready_to_send' | null {
  return input.countryCode === 'VN' && input.isSaleDocument && !input.isSent
    ? 'ready_to_send'
    : null;
}

/**
 * _compute_show_reset_to_draft_button (account_move.py:139-143): sent
 * invoices hide the reset-to-draft button; every other invoice keeps it.
 */
export function showResetToDraft(isSent: boolean): boolean {
  return !isSent;
}
