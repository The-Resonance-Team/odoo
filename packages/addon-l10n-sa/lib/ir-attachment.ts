/**
 * ir.attachment unlink guard of l10n_sa/models/ir_attachment.py:9-27.
 *
 * Odoo forbids deleting the invoice PDF of a posted Saudi move because ZATCA
 * requires the archived document; the pure part is selecting the moves and
 * composing the error.
 */
export interface IrAttachmentLike {
  readonly resModel: string | null;
  readonly resField: string | null;
  readonly resId: number | null;
}

export interface SaMoveLike {
  readonly id: number;
  readonly countryCode: string | null;
  readonly state: string;
  readonly invoicePdfName: string | null;
}

/** _get_posted_pdf_moves_to_check (ir_attachment.py:17-27), the res ids part. */
export function invoicePdfMoveResIds(attachments: readonly IrAttachmentLike[]): readonly number[] {
  const ids: number[] = [];
  for (const attachment of attachments) {
    if (
      attachment.resModel === 'account.move' &&
      attachment.resField === 'invoice_pdf_report_file' &&
      attachment.resId !== null &&
      !ids.includes(attachment.resId)
    ) {
      ids.push(attachment.resId);
    }
  }
  return ids;
}

/**
 * _get_posted_pdf_moves_to_check: browse(res_ids).exists(), so ids missing
 * from `moves` are dropped and duplicates collapse to one record.
 */
export function postedPdfMovesToCheck(
  attachments: readonly IrAttachmentLike[],
  moves: readonly SaMoveLike[],
): readonly SaMoveLike[] {
  const byId = new Map(moves.map((move) => [move.id, move]));
  return invoicePdfMoveResIds(attachments)
    .map((id) => byId.get(id))
    .filter((move): move is SaMoveLike => move !== undefined);
}

/** The filtered(lambda move: move.country_code == 'SA' and move.state == 'posted'). */
export function restrictedPostedPdfMoves(moves: readonly SaMoveLike[]): readonly SaMoveLike[] {
  return moves.filter((move) => move.countryCode === 'SA' && move.state === 'posted');
}

/**
 * _unlink_except_posted_pdf_invoices (ir_attachment.py:9-15): the UserError
 * message, or null when the unlink is allowed. Names join with ', '.
 */
export function postedPdfUnlinkErrorMessage(restrictedMoves: readonly SaMoveLike[]): string | null {
  if (restrictedMoves.length === 0) return null;
  const names = restrictedMoves
    .map((move) => move.invoicePdfName)
    .filter((name): name is string => Boolean(name));
  return `The Invoice PDF(s) cannot be deleted according to ZATCA rules: ${names.join(', ')}`;
}
