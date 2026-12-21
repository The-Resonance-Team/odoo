/**
 * Malaysian partner classification.
 *
 * Odoo source: addons/l10n_my/models/res_partner.py:7-11 (Odoo 20 @
 * 67611077d3ee), an override of the base _compute_is_company
 * (odoo/addons/base/models/res_partner.py:951-960).
 */

/** The partner fields the MY override reads. */
export interface MyPartnerCompanyInput {
  /** `country_code` (country_id.code). */
  readonly countryCode: string | null;
  /** The value the base compute produced: own commercial entity and has_vat. */
  readonly isCompany: boolean;
  /** `vat` (Tax ID). */
  readonly vat: string | null;
}

/**
 * A Malaysian Tax ID starting with "IG" identifies an individual, so the
 * partner stops being a company. Odoo compares `vat.upper().startswith("IG")`
 * on a record whose base is_company implies has_vat, so vat is never empty
 * there; a null vat is treated as not matching instead of raising.
 *
 * res_partner.py:7-11:
 * ```
 * def _compute_is_company(self):
 *     super()._compute_is_company()
 *     for partner in self:
 *         if partner.country_code == 'MY' and partner.is_company and partner.vat.upper().startswith("IG"):
 *             partner.is_company = False
 * ```
 */
export function myComputeIsCompany(input: MyPartnerCompanyInput): boolean {
  if (input.countryCode !== 'MY' || !input.isCompany) {
    return input.isCompany;
  }
  return !(input.vat ?? '').toUpperCase().startsWith('IG');
}
