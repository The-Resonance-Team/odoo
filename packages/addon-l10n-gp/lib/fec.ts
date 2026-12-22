/**
 * The pure decisions of the French FEC export that Guadeloupe's overseas
 * status feeds into (l10n_fr_account/wizard/account_fr_fec_export_wizard.py).
 */

import { isDomTomCountry } from './country';
import { computeHasVat } from './fiscal-identifiers';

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
 * `_get_company_legal_data` (l10n_fr_account/wizard/account_fr_fec_export_wizard.py:79-96):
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
