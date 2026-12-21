/**
 * Philippines country decisions of l10n_ph, pure.
 *
 * Sources: l10n_ph/models/res_partner.py and the base VAT helper
 * odoo/addons/base/models/res_partner.py:2180-2185.
 */

/** ISO code of the Philippines in Odoo's res.country (base.ph). */
export const PH_COUNTRY_CODE = 'PH';

/** res.partner.l10n_ph_entity_type selection (res_partner.py:95-98). */
export type PhEntityType = 'individual' | 'corporation';

/**
 * Whether a partner's fiscal_country_codes contain the Philippines
 * (res_partner.py:118 and :142 test 'PH' in the code list).
 */
export function isPhFiscalCountry(fiscalCountryCodes: readonly string[]): boolean {
  return fiscalCountryCodes.includes(PH_COUNTRY_CODE);
}

/**
 * _compute_is_company override (res_partner.py:141-145): for a PH partner
 * with an entity type, the entity type decides whether it is a company.
 * Returns null when the override does not apply, so the caller runs the
 * standard compute.
 */
export function phEntityIsCompany(
  countryCode: string | null | undefined,
  entityType: PhEntityType | null | undefined,
): boolean | null {
  if (countryCode !== PH_COUNTRY_CODE || !entityType) return null;
  return entityType === 'corporation';
}

/** _commercial_fields addition (res_partner.py:111-113). */
export const PH_COMMERCIAL_FIELDS = ['l10n_ph_branch_code'] as const;
