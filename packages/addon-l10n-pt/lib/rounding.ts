/**
 * Odoo's rounding modes (account/models/account_tax.py:1941-1965): 'excluded',
 * 'included' and 'mixed'. pkg-tax ports only 'mixed' and 'included'.
 */
export type PtRoundingMode = 'excluded' | 'included' | 'mixed';

/**
 * Portugal rounds taxes as price-included. Odoo 20 extends both rounding
 * entry points of account.tax and forces mode 'included' when the company's
 * fiscal country is PT:
 *
 * - `_round_tax_details_tax_amounts` (l10n_pt/models/account_tax.py:8-13)
 * - `_round_tax_details_base_lines` (l10n_pt/models/account_tax.py:16-21)
 *
 * The same override is mirrored in the web client at
 * l10n_pt/static/src/helpers/account_tax.js:12-28 (both helpers).
 *
 * The comparison is exact: Odoo compares `company.account_fiscal_country_id.code`
 * with the string 'PT', so a null country or another casing keeps the caller's
 * mode. `mode` defaults to 'mixed', like the Odoo signature.
 *
 * In this rewrite the runtime seam is pkg-tax's `pt-included-rounding` tax
 * option (defaultFor PT), which has its own differential vector captured from
 * Odoo 20 with l10n_pt installed; this function is the localization's plain
 * statement of the same policy, without the tax engine.
 */
export function ptTaxRoundingMode(
  countryCode: string | null | undefined,
  mode: PtRoundingMode = 'mixed',
): PtRoundingMode {
  return countryCode === 'PT' ? 'included' : mode;
}
