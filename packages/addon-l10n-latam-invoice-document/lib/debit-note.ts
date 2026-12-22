/**
 * `account.debit.note.create_debit` post-processing
 * (wizards/account_debit_note.py:7-15): when the returned action carries a
 * `res_id`, the caller recomputes the new move's LATAM document type and runs
 * the document-type onchange. Odoo tests the id for truth, so 0 counts as
 * absent.
 */
export function shouldRecomputeDebitDocumentType(resId: number | null): boolean {
  return Boolean(resId);
}

/**
 * `_prepare_default_values` (wizards/account_debit_note.py:17-21): the LATAM
 * document type is cleared so the credit-note constraint does not fire while
 * the debit note is created. The rest of the values come from the base wizard.
 */
export function debitNoteDefaultValues<T extends object>(
  base: T,
): T & { readonly l10n_latam_document_type_id: false } {
  return { ...base, l10n_latam_document_type_id: false };
}
