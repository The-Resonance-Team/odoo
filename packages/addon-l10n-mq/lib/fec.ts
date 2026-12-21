/**
 * The pure decisions of the French FEC export that Martinique's overseas
 * status feeds into (l10n_fr_account/wizard/account_fr_fec_export_wizard.py).
 */

import { isDomTomCountry } from './country';

/**
 * `_compute_has_vat` (odoo/addons/base/models/res_partner.py:941-945): a VAT is
 * present when it is truthy and not one of the placeholder values. Odoo stores
 * the truthiness of that expression in a Boolean field.
 */
export function computeHasVat(vat: string | null | undefined): boolean {
  return Boolean(vat) && vat !== '/' && vat !== 'na' && vat !== 'NA';
}

/** `VAT_SIREN_RE` (l10n_fr/models/res_partner.py:6). */
const VAT_SIREN_RE = /^FR[A-Z0-9]{2}([0-9]{9})$/i;

/**
 * `_l10n_fr_get_siren_from_vat` (l10n_fr/models/res_partner.py:19-23): remove
 * spaces and extract the nine digits after FR and the two VAT key characters;
 * null when the VAT does not fully match.
 */
export function sirenFromVat(vat: string | null | undefined): string | null {
  const match = VAT_SIREN_RE.exec((vat ?? '').replaceAll(' ', ''));
  return match ? match[1] : null;
}

/** The company fields `_get_company_legal_data` reads. */
export interface CompanyLegalDataInput {
  /** `company.account_fiscal_country_id.country_group_codes`; null when it has no fiscal country. */
  readonly fiscalCountryGroupCodes: readonly string[] | null | undefined;
  /** `company.country_id.code`; null when no country is set. */
  readonly countryCode: string | null | undefined;
  /** `company.vat`. */
  readonly vat: string | null | undefined;
  /** `stdnum.fr.siren.is_valid`, injected: stdnum is outside this port. */
  readonly isSirenValid: (siren: string) => boolean;
}

/**
 * `_get_company_legal_data` (l10n_fr_account/wizard/account_fr_fec_export_wizard.py:79-97):
 * no VAT or a DOM-TOM fiscal country gives an empty legal id; a company whose
 * country is exactly FR and whose VAT has at least 13 characters gives its
 * SIREN when that SIREN is valid; every other case keeps the whole VAT.
 * `vat[4:13]` is Python's half-open slice.
 */
export function companyLegalData(input: CompanyLegalDataInput): string {
  const { fiscalCountryGroupCodes, countryCode, vat, isSirenValid } = input;
  if (!computeHasVat(vat) || isDomTomCountry(fiscalCountryGroupCodes)) return '';
  const value = vat ?? '';
  if (countryCode === 'FR' && value.length >= 13 && isSirenValid(value.slice(4, 13))) {
    return value.slice(4, 13);
  }
  return value;
}
