// Port of the ETA attachment deletion guards.
//
// Source: odoo-old/addons/l10n_eg_edi_eta/models/ir_attachment.py:6-29 and
// models/account_move.py:228-231.

export const ETA_ATTACHMENT_GUARD = {
  jsonDescription: 'ETA Request-Response JSON not to be deleted',
  jsonError: 'You cannot delete the JSON attachment once invoice is sent to ETA.',
  pdfError: 'You cannot delete PDF of invoice which is already sent to ETA.',
} as const;

export interface EtaGuardedAttachment {
  readonly description?: string | null;
  readonly resModel?: string | null;
  readonly resField?: string | null;
}

export interface EtaGuardedMove {
  readonly countryCode: string | null | undefined;
  readonly submissionState: string | null | undefined;
}

/**
 * `_prevent_eta_accepted_json_deletion` and
 * `_prevent_eta_accepted_invoice_pdf_deletion` (ir_attachment.py:7-29): an
 * accepted Egyptian move keeps its ETA JSON attachment and its invoice PDF.
 * Returns the Odoo UserError message or null; the caller raises it.
 */
export function etaAttachmentDeletionError(
  attachment: EtaGuardedAttachment,
  move: EtaGuardedMove,
): string | null {
  if (move.countryCode !== 'EG' || move.submissionState !== 'accepted') return null;
  if (
    attachment.description === ETA_ATTACHMENT_GUARD.jsonDescription &&
    attachment.resModel === 'account.move'
  ) {
    return ETA_ATTACHMENT_GUARD.jsonError;
  }
  if (attachment.resField === 'invoice_pdf_report_file' && attachment.resModel === 'account.move') {
    return ETA_ATTACHMENT_GUARD.pdfError;
  }
  return null;
}

/** `_get_fields_to_detach` (account_move.py:228-231): the ETA JSON is detached with the move. */
export const ETA_DETACHED_FIELDS = ['l10n_eg_eta_json_doc_file'] as const;
