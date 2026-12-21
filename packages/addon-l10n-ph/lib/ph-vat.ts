/**
 * Philippines TIN/branch decisions, pure.
 *
 * Source: odoo/addons/base/models/res_partner.py:2181-2185 (regex and
 * check_vat_ph) and l10n_ph/models/res_partner.py:131-139 (branch code).
 */

/**
 * _check_vat_ph_re = re.compile(r"\d{3}-\d{3}-\d{3}(-\d{3,5})?$")
 * with the trailing newline Python's $ accepts made explicit.
 */
export const PH_VAT_PATTERN = /^\d{3}-\d{3}-\d{3}(-\d{3,5})?\n?$/;

/**
 * check_vat_ph (res_partner.py:2184-2185): 11 to 17 characters matching the
 * TIN pattern, optionally followed by a 3-5 digit branch code.
 */
export function checkPhVat(vat: string): boolean {
  return vat.length >= 11 && vat.length <= 17 && PH_VAT_PATTERN.test(vat);
}

/**
 * _compute_branch_code (l10n_ph/models/res_partner.py:131-139): for a PH
 * partner, the branch code is the optional branch group of the TIN without
 * its leading dash; false when absent. The regex is matched without the
 * length check, exactly like Odoo.
 */
export function phVatBranchCode(
  countryCode: string | null | undefined,
  vat: string | null | undefined,
): string | false {
  if (countryCode !== 'PH' || !vat) return false;
  const branch = PH_VAT_PATTERN.exec(vat)?.[1];
  return (branch && branch.slice(1)) || false;
}
