// Declaration fields on document copy.

/** The two defaults both `copy_data` overrides remove together. */
export interface DeclarationCopyValues {
  l10n_it_edi_doi_id?: number | null;
  fiscal_position_id?: number | null;
}

/**
 * `account.move.copy_data` (account_move.py:153-164) and
 * `sale.order.copy_data` (sale_order.py:138-146): drop the declaration and its
 * fiscal position from the copy defaults when the declaration has validity
 * warnings. Other defaults are the caller's.
 */
export function copyDeclarationValues(
  values: DeclarationCopyValues,
  validityWarnings: readonly string[],
): DeclarationCopyValues {
  return validityWarnings.length === 0 ? values : {};
}
