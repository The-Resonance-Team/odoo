// account.journal extension of l10n_no.
// Source: odoo-old/addons/l10n_no/models/account_journal.py:8-14.

/** The selection value l10n_no adds to invoice_reference_model. */
export const NORWAY_INVOICE_REFERENCE_MODEL = 'no';

/** Its label, including Odoo's example KID reference. */
export const NORWAY_INVOICE_REFERENCE_LABEL = 'Norway (000001024000083)';

/**
 * The ondelete callback of the added selection value: deleting the option
 * rewrites journals using it to Odoo's default model.
 */
export function invoiceReferenceModelOnDelete(): 'odoo' {
  return 'odoo';
}
