/**
 * Greek-company decision shared by the delivery-note port of Odoo 20
 * `l10n_gr_edi_delivery_note`.
 */

/**
 * Whether the company's fiscal country is Greece.
 *
 * Odoo 20 `l10n_gr_edi_delivery_note/models/stock_picking.py:81-84`
 * (`_compute_is_greek_company`): `is_greek_company` is
 * `company_id.account_fiscal_country_id.code == 'GR'`. The same comparison
 * gates the move-purpose default (stock_picking.py:12-13), the measurement
 * unit (stock_move.py:28) and the new-picking address values
 * (stock_move.py:36).
 */
export function isGreekCompany(countryCode: string | null | undefined): boolean {
  return countryCode === 'GR';
}
