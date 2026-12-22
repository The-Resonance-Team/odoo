// Pure port of the l10n_si account.journal extension.
//
// Source: odoo-old/addons/l10n_si/models/account_journal.py:1-10 (Odoo 20 @
// 67611077d3ee). The selection entry itself lives in reference.ts
// (SI_INVOICE_REFERENCE_MODEL / SI_INVOICE_REFERENCE_LABEL); this module ports
// the defaulting helper the entry feeds.

/**
 * The model written back when `si` leaves the selection
 * (account_journal.py:8-10, `ondelete={'si': ... 'odoo'}`).
 */
export const SI_INVOICE_REFERENCE_FALLBACK = 'odoo';

/**
 * _default_invoice_reference_model (account/models/account_journal.py:60-68):
 * the first selection value starting with the company country code, lowercased,
 * else `odoo`. `availableModels` is the selection's values in declaration order
 * (`self._fields['invoice_reference_model'].get_values(env)`).
 */
export function defaultInvoiceReferenceModel(
  countryCode: string | null | undefined,
  availableModels: readonly string[],
): string {
  const code = countryCode ? countryCode.toLowerCase() : '';
  if (code) {
    for (const model of availableModels) {
      if (model.startsWith(code)) return model;
    }
  }
  return SI_INVOICE_REFERENCE_FALLBACK;
}
