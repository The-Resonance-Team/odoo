/**
 * Invoice-title decision of l10n_bh's `_l10n_gcc_get_invoice_title`
 * (account_move.py:7-20).
 *
 * Odoo's method is an override of l10n_gcc_invoice's hook. The superclass
 * implementation returns False (l10n_gcc_invoice/models/account_move.py:28-31),
 * so `false` means "delegated to super", exactly as the Odoo tests assert with
 * `assertFalse`. Translations are not ported: the English source strings are
 * returned.
 */

/** The title l10n_bh decides, or false when it delegates to super. */
export type BhInvoiceTitle = 'Tax Invoice' | 'Simplified Tax Invoice' | false;

/** The invoice and company values the Odoo method reads. */
export interface BhInvoiceTitleInput {
  /** `company_id.country_code` (partner country code, null when unset). */
  readonly companyCountryCode: string | null | undefined;
  /** `company_id.vat`; empty string and null are falsy as in Odoo. */
  readonly companyVat: string | null | undefined;
  /**
   * `'debit_origin_id' in self._fields and self.debit_origin_id`
   * (account_move.py:13): true only when account_debit_note is installed and
   * the move carries a debit origin.
   */
  readonly debitOrigin: boolean;
  /**
   * `commercial_partner_id.vat`: for a contact this is the parent company's
   * VAT, not the contact's own (account_move.py:17).
   */
  readonly commercialPartnerVat: string | null | undefined;
}

/**
 * The title for a Bahrain company invoice (account_move.py:9-20):
 * - a company outside Bahrain, a company without VAT, or a debit note
 *   delegates to super (`false`);
 * - a commercial partner without VAT gets "Simplified Tax Invoice";
 * - otherwise "Tax Invoice".
 */
export function bhInvoiceTitle(input: BhInvoiceTitleInput): BhInvoiceTitle {
  if (input.companyCountryCode !== 'BH' || !input.companyVat || input.debitOrigin) {
    return false;
  }
  if (!input.commercialPartnerVat) {
    return 'Simplified Tax Invoice';
  }
  return 'Tax Invoice';
}
