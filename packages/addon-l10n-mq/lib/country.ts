/**
 * Martinique's country data and the French overseas helpers that decide with
 * it.
 *
 * MQ is a French overseas department: res.country gives it the euro and phone
 * code 596 (odoo/addons/base/data/res_country_data.xml:1014-1019), base puts it
 * in the DOM-TOM country group (res_country_data.xml:1781-1791, also SEPA at
 * :1747-1762) and l10n_fr puts it in the France-Monaco-DROM group used by the
 * domestic fiscal position (l10n_fr/data/res_country_data.xml:10-24).
 */

/** The res.country values this port reads. */
export interface CountryFacts {
  readonly code: string;
  readonly name: string;
  readonly currencyCode: string;
  readonly phoneCode: number;
}

/** base.mq (odoo/addons/base/data/res_country_data.xml:1014-1019). */
export const MQ_COUNTRY: CountryFacts = {
  code: 'MQ',
  name: 'Martinique',
  currencyCode: 'EUR',
  phoneCode: 596,
};

/** The res.country.group values this port reads. */
export interface CountryGroupFacts {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly countryCodes: readonly string[];
}

/** base.dom-tom (odoo/addons/base/data/res_country_data.xml:1781-1791). */
export const DOM_TOM_COUNTRY_GROUP: CountryGroupFacts = {
  xmlid: 'base.dom-tom',
  code: 'DOM-TOM',
  name: 'DOM-TOM',
  countryCodes: ['YT', 'GP', 'MQ', 'GF', 'RE', 'PF', 'PM', 'MF', 'BL', 'NC'],
};

/** l10n_fr.fr_and_mc_and_drom (l10n_fr/data/res_country_data.xml:10-24). */
export const FR_MC_DROM_COUNTRY_GROUP: CountryGroupFacts = {
  xmlid: 'l10n_fr.fr_and_mc_and_drom',
  code: 'FR-MC-DROM',
  name: 'France and Monaco and Drom',
  countryCodes: ['FR', 'MC', 'GF', 'GP', 'MQ', 'RE', 'YT'],
};

/**
 * `_get_france_country_codes` (l10n_fr/models/res_company.py:23-26): every
 * code representing France or a DOM-TOM. res.country stores uppercase codes.
 */
export const FRANCE_COUNTRY_CODES: readonly string[] = [
  'FR',
  'MF',
  'MQ',
  'NC',
  'PF',
  'RE',
  'GF',
  'GP',
  'TF',
  'BL',
  'PM',
  'YT',
  'WF',
];

/**
 * `_compute_country_group_codes` (odoo/addons/base/models/res_country.py:187-194):
 * the codes of the country's groups, or [''] when it has none, so consumers can
 * iterate a Json field that is never an empty list.
 */
export function countryGroupCodes(
  groupCodes: readonly (string | null | undefined)[],
): readonly string[] {
  const codes = groupCodes.filter((code): code is string => Boolean(code));
  return codes.length > 0 ? codes : [''];
}

/**
 * `_compute_is_france_country` (l10n_fr/models/res_company.py:18-20), also used
 * by res.partner's `_compute_l10n_fr_is_french`
 * (l10n_fr/models/res_partner.py:15-17): an exact membership test on the
 * uppercase codes.
 */
export function isFranceCountry(countryCode: string | null | undefined): boolean {
  if (countryCode === null || countryCode === undefined) return false;
  return FRANCE_COUNTRY_CODES.includes(countryCode);
}

/**
 * `_is_accounting_unalterable` (l10n_fr/models/res_company.py:28-31): no VAT
 * and no country keeps accounting alterable; otherwise the country must be a
 * French code. A company with a VAT but no country is alterable, because the
 * empty recordset is falsy in Odoo.
 */
export function isAccountingUnalterable(input: {
  readonly hasVat: boolean;
  readonly countryCode: string | null | undefined;
}): boolean {
  const { hasVat, countryCode } = input;
  if (!hasVat && !countryCode) return false;
  if (countryCode === null || countryCode === undefined) return false;
  return FRANCE_COUNTRY_CODES.includes(countryCode);
}

/**
 * FEC export check (l10n_fr_account/wizard/account_fr_fec_export_wizard.py:90):
 * a fiscal country in the DOM-TOM group has no SIREN. The group is read from
 * `account_fiscal_country_id`, not from the company's own country.
 */
export function isDomTomCountry(groupCodes: readonly string[] | null | undefined): boolean {
  return (groupCodes ?? []).includes(DOM_TOM_COUNTRY_GROUP.code);
}
