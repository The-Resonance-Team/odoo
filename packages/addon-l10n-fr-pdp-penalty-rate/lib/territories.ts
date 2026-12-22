/**
 * French territory classification used by the e-invoicing applicability
 * compute.
 *
 * This mirrors `l10n_fr_pdp/utils/drom_com_territories.py`
 * (`l10n_fr_pdp/utils/drom_com_territories.py:18-50,96,110-124`), a module of
 * the sibling `l10n_fr_pdp` addon this addon depends on. It is reproduced here
 * because `addon-l10n-fr-pdp` is not available on this branch; when it lands,
 * this module should delegate to it instead of keeping a second copy.
 */

export type TerritoryType = 'metro' | 'drom_einvoicing' | 'drom_ereporting' | 'com';

/** Metropolitan France country codes (`FRANCE_METRO`). */
export const FRANCE_METRO = ['FR'] as const;
/** DROM territories subject to e-invoicing (`DROM_E_INVOICING`). */
export const DROM_E_INVOICING = ['GP', 'MQ', 'RE'] as const;
/** DROM territories subject to e-reporting (`DROM_E_REPORTING`). */
export const DROM_E_REPORTING = ['GF', 'YT'] as const;
/** Overseas collectivities (`COM_TERRITORIES`). */
export const COM_TERRITORIES = ['BL', 'MF', 'PM', 'PF', 'WF', 'TF', 'NC'] as const;
/** Territory types inside the French e-invoicing scope (`E_INVOICING_ZONES`). */
export const E_INVOICING_ZONES: ReadonlySet<TerritoryType> = new Set(['metro', 'drom_einvoicing']);

const FRANCE_METRO_SET: ReadonlySet<string> = new Set(FRANCE_METRO);
const DROM_E_INVOICING_SET: ReadonlySet<string> = new Set(DROM_E_INVOICING);
const DROM_E_REPORTING_SET: ReadonlySet<string> = new Set(DROM_E_REPORTING);
const COM_TERRITORIES_SET: ReadonlySet<string> = new Set(COM_TERRITORIES);

/**
 * Territory type for a country code.
 *
 * Mirrors `get_territory_type` (`drom_com_territories.py:110-124`): the code
 * is upper-cased and unknown or empty codes yield null.
 */
export function getTerritoryType(countryCode: string | null | undefined): TerritoryType | null {
  if (!countryCode) {
    return null;
  }
  const code = countryCode.toUpperCase();
  if (FRANCE_METRO_SET.has(code)) {
    return 'metro';
  }
  if (DROM_E_INVOICING_SET.has(code)) {
    return 'drom_einvoicing';
  }
  if (DROM_E_REPORTING_SET.has(code)) {
    return 'drom_ereporting';
  }
  if (COM_TERRITORIES_SET.has(code)) {
    return 'com';
  }
  return null;
}

/** Whether a territory type belongs to the e-invoicing scope. */
export function isEInvoicingTerritory(territoryType: TerritoryType | null): boolean {
  return territoryType !== null && E_INVOICING_ZONES.has(territoryType);
}

/**
 * The `l10n_fr_pdp_late_payment_penalties_applicable` compute.
 *
 * Mirrors `res.company._compute_l10n_fr_pdp_late_payment_penalties_applicable`
 * (`l10n_fr_pdp_penalty_rate/models/res_company.py:22-28`): the fiscal country
 * code is classified and the flag is true only inside the e-invoicing zones.
 */
export function latePaymentPenaltiesApplicableForCountry(
  countryCode: string | null | undefined,
): boolean {
  return isEInvoicingTerritory(getTerritoryType(countryCode));
}
