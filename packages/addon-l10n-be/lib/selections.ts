// Selection values the Belgium localizations add, as pure data.
//
// Source: odoo-old/addons/l10n_be/models/account_journal.py:7-12 and
// account_tax.py:4-9 (Odoo 20 @ 67611077d3ee).

/** The Belgian invoice reference model ('be'). */
export const BE_INVOICE_REFERENCE_MODEL = 'be';

/** Its label, including the example structured communication. */
export const BE_INVOICE_REFERENCE_MODEL_LABEL = 'Belgium (+++000/2024/00182+++)';

/** The model Odoo writes when 'be' is removed from the selection. */
export const BE_INVOICE_REFERENCE_MODEL_FALLBACK = 'odoo';

/**
 * account_journal.py:12 ondelete: records using 'be' fall back to 'odoo'
 * when the selection value disappears. Other values are untouched.
 */
export function beInvoiceReferenceModelOnDelete(current: string): string {
  return current === BE_INVOICE_REFERENCE_MODEL ? BE_INVOICE_REFERENCE_MODEL_FALLBACK : current;
}

export interface BeTaxScopeSelection {
  readonly value: 'merch' | 'invest';
  readonly label: string;
}

/** account_tax.py:7-9: two extra tax scopes. */
export const BE_TAX_SCOPES: readonly BeTaxScopeSelection[] = [
  { value: 'merch', label: 'Merchandise' },
  { value: 'invest', label: 'Investment' },
];
