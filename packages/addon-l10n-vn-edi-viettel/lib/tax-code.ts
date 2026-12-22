// Pure port of the SInvoice tax-code checks of Odoo 20.
// Source: odoo-old/addons/l10n_vn_edi_viettel/models/account_move.py
//   AccountMove.l10n_vn_edi_fetch_files_with_tax_code :641-664
// (Odoo 20 @ 67611077d3ee).
// The lookup API call, the UserError raising and the file fetch stay in the caller.

/**
 * The C-symbol guard (account_move.py:646-647): only invoice numbers issued
 * with a tax-authority code can fetch one.
 */
export function taxCodeFetchError(invoiceNumber: string | null): string | null {
  if (invoiceNumber?.startsWith('C')) {
    return null;
  }
  return "This invoice uses a symbol without the tax authority's code. There is no code to be fetched.";
}

/**
 * The codeOfTax guard (account_move.py:659-661): the tax code must exist on
 * the SInvoice side before the files are fetched.
 */
export function codeOfTaxError(codeOfTax: string | null | undefined): string | null {
  if (codeOfTax) {
    return null;
  }
  return 'The Code Of Tax is not available for this invoice. Please make sure it has been processed on SInvoice side.';
}
