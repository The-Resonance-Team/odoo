// Pure port of the e-invoice tax detail aggregation.
// Source: odoo-old/addons/l10n_in/models/account_invoice.py:582-593
// (Odoo 20 @ 67611077d3ee).
import type { EdiTaxDetailMap, EdiTaxDetailsByCode } from './types';

/** The numeric value of a line code entry; boolean flags count as absent. */
export function codeNumber(details: EdiTaxDetailsByCode, code: string): number {
  const value = details[code];
  return typeof value === 'number' ? value : 0;
}

/**
 * `_get_l10n_in_tax_details_by_line_code` (account_invoice.py:582-593): group
 * the tax detail entries by line code, keeping the first rate and summing
 * company-currency and document amounts. `is_reverse_charge` is set when any
 * entry is reverse-charged.
 */
export function getTaxDetailsByLineCode(taxDetails: EdiTaxDetailMap): EdiTaxDetailsByCode {
  const details: Record<string, number | boolean> = {};
  for (const taxDetail of Object.values(taxDetails)) {
    if (taxDetail.isReverseCharge) details.is_reverse_charge = true;
    const { lineCode } = taxDetail;
    if (!(`${lineCode}_rate` in details)) details[`${lineCode}_rate`] = taxDetail.taxRate;
    if (!(`${lineCode}_amount` in details)) details[`${lineCode}_amount`] = 0.0;
    if (!(`${lineCode}_amount_currency` in details)) details[`${lineCode}_amount_currency`] = 0.0;
    details[`${lineCode}_amount`] = codeNumber(details, `${lineCode}_amount`) + taxDetail.taxAmount;
    details[`${lineCode}_amount_currency`] =
      codeNumber(details, `${lineCode}_amount_currency`) + taxDetail.taxAmountCurrency;
  }
  return details;
}
