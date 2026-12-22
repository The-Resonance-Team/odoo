// Port of the DROM-COM territory rules of Odoo 20 l10n_fr_pdp, plus the
// French-terminology country set of res.company.
// Source: odoo-old/addons/l10n_fr_pdp/utils/drom_com_territories.py:18-148
//         odoo-old/addons/l10n_fr_pdp/models/res_company.py:92-94

/** DROM with the metropolitan VAT regime: e-invoicing applies between them. */
export const DROM_E_INVOICING: ReadonlySet<string> = new Set(['GP', 'MQ', 'RE']);

/** DROM with a specific VAT regime: generally e-reporting only. */
export const DROM_E_REPORTING: ReadonlySet<string> = new Set(['GF', 'YT']);

/** Overseas collectivities treated as non-domestic territories. */
export const COM_TERRITORIES: ReadonlySet<string> = new Set([
  'BL',
  'MF',
  'PM',
  'PF',
  'WF',
  'TF',
  'NC',
]);

/** All French overseas territories (DROM-COM). */
export const ALL_DROM_COM: ReadonlySet<string> = new Set([
  ...DROM_E_INVOICING,
  ...DROM_E_REPORTING,
  ...COM_TERRITORIES,
]);

/** Metropolitan France. */
export const FRANCE_METRO: ReadonlySet<string> = new Set(['FR']);

/** Every French territory: metropolitan France plus DROM-COM. */
export const ALL_FRANCE_TERRITORIES: ReadonlySet<string> = new Set([
  ...FRANCE_METRO,
  ...ALL_DROM_COM,
]);

/** Country codes that PPF XML flows (Flux 1 and Flux 10) transmit as 'FR'. */
export const COUNTRY_CODE_MAPPED_TO_FR: ReadonlySet<string> = new Set([
  'GP',
  'MQ',
  'GF',
  'RE',
  'YT',
  'BL',
  'MF',
  'PM',
  'WF',
  'TF',
]);

export interface SpecificIdentifierScheme {
  readonly qualifier: string;
  readonly name: string;
  readonly description: string;
}

/** Flux 10 identifier schemes for territories whose entities may have no SIREN. */
export const SPECIFIC_IDENTIFIER_SCHEMES: ReadonlyMap<string, SpecificIdentifierScheme> = new Map([
  ['NC', { qualifier: '0228', name: 'RIDET', description: 'New Caledonia business identifier' }],
  [
    'PF',
    { qualifier: '0229', name: 'TAHITI', description: 'French Polynesia business identifier' },
  ],
  ['WF', { qualifier: '0227', name: 'WF_ID', description: 'Wallis & Futuna business identifier' }],
]);

export type TerritoryType = 'metro' | 'drom_einvoicing' | 'drom_ereporting' | 'com';

/** Territories where e-invoicing applies instead of e-reporting. */
export const E_INVOICING_ZONES: ReadonlySet<TerritoryType> = new Set(['metro', 'drom_einvoicing']);

/** is_france_territory (drom_com_territories.py:103-107). */
export function isFranceTerritory(countryCode: string | null | undefined): boolean {
  if (!countryCode) {
    return false;
  }
  return ALL_FRANCE_TERRITORIES.has(countryCode.toUpperCase());
}

/** get_territory_type (drom_com_territories.py:110-124). */
export function getTerritoryType(countryCode: string | null | undefined): TerritoryType | null {
  if (!countryCode) {
    return null;
  }
  const code = countryCode.toUpperCase();
  if (FRANCE_METRO.has(code)) {
    return 'metro';
  }
  if (DROM_E_INVOICING.has(code)) {
    return 'drom_einvoicing';
  }
  if (DROM_E_REPORTING.has(code)) {
    return 'drom_ereporting';
  }
  if (COM_TERRITORIES.has(code)) {
    return 'com';
  }
  return null;
}

/**
 * should_use_einvoicing (drom_com_territories.py:127-134): Flux 1 applies
 * when both parties sit in an e-invoicing zone. Python's issubset is false
 * when either side is unknown, which the null check reproduces.
 */
export function shouldUseEinvoicing(
  companyCountryCode: string | null | undefined,
  partnerCountryCode: string | null | undefined,
): boolean {
  const companyType = getTerritoryType(companyCountryCode);
  const partnerType = getTerritoryType(partnerCountryCode);
  return (
    companyType !== null &&
    partnerType !== null &&
    E_INVOICING_ZONES.has(companyType) &&
    E_INVOICING_ZONES.has(partnerType)
  );
}

/**
 * map_country_code_for_ppf (drom_com_territories.py:135-140): mapped
 * territories become 'FR'; every other code is returned unchanged (the value
 * is not upper-cased here).
 */
export function mapCountryCodeForPpf(
  countryCode: string | null | undefined,
): string | null | undefined {
  if (COUNTRY_CODE_MAPPED_TO_FR.has((countryCode ?? '').toUpperCase())) {
    return 'FR';
  }
  return countryCode;
}

/** get_specific_identifier_scheme (drom_com_territories.py:143-148). */
export function getSpecificIdentifierScheme(
  countryCode: string | null | undefined,
): SpecificIdentifierScheme | undefined {
  if (!countryCode) {
    return undefined;
  }
  return SPECIFIC_IDENTIFIER_SCHEMES.get(countryCode.toUpperCase());
}

/** Countries whose French e-invoicing wording is used (res_company.py:92-94). */
export const FRENCH_TERMINOLOGY_COUNTRY_CODES: ReadonlySet<string> = new Set([
  'FR',
  'GP',
  'MQ',
  'RE',
]);

/** _l10n_fr_pdp_uses_french_terminology (res_company.py:92-94). */
export function usesFrenchTerminology(countryCode: string | null | undefined): boolean {
  return countryCode != null && FRENCH_TERMINOLOGY_COUNTRY_CODES.has(countryCode);
}
