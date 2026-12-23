/**
 * France, its overseas territories and the country groups this localization
 * uses.
 *
 * Sources: odoo-old/addons/l10n_fr/models/res_company.py:22-31 (the France
 * country codes and the accounting-unalterability rule),
 * odoo-old/addons/l10n_fr/models/res_partner.py:12-17 (is-french compute),
 * odoo-old/addons/l10n_fr_account/wizard/account_fr_fec_export_wizard.py:90
 * (DOM-TOM check by country group code) and
 * odoo-old/addons/l10n_fr_account/data/account_data.xml:5-25 (the
 * EU-VAT-without-Monaco group).
 */

/**
 * `res.company._get_france_country_codes`
 * (l10n_fr/models/res_company.py:22-26): France and every DOM-TOM code.
 */
export const FRANCE_COUNTRY_CODES = [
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
] as const;

/** True when `code` is France or one of its overseas territories. */
export function isFranceCountryCode(code: string | null | undefined): boolean {
  return code != null && (FRANCE_COUNTRY_CODES as readonly string[]).includes(code);
}

/**
 * `res.company.is_france_country` (l10n_fr/models/res_company.py:17-20) and
 * `res.partner.l10n_fr_is_french` (l10n_fr/models/res_partner.py:14-17): both
 * compare the record's country code against the France list.
 */
export function isFrenchCountry(code: string | null | undefined): boolean {
  return isFranceCountryCode(code);
}

/**
 * `res.company._is_accounting_unalterable`
 * (l10n_fr/models/res_company.py:28-31): a company with neither a VAT nor a
 * country is not French for accounting; otherwise its country code decides.
 */
export function isAccountingUnalterable(input: {
  readonly hasVat: boolean;
  readonly countryCode: string | null | undefined;
}): boolean {
  if (!input.hasVat && !input.countryCode) return false;
  return isFranceCountryCode(input.countryCode);
}

/**
 * The `DOM-TOM` country group code of Odoo base data
 * (odoo-old/odoo/addons/base/data/res_country_data.xml:1780-1790). A country's
 * `country_group_codes` contains it when the country belongs to the group;
 * the FEC export excludes those from the EU fiscal territory
 * (account_fr_fec_export_wizard.py:90).
 */
export const DOM_TOM_COUNTRY_GROUP_CODE = 'DOM-TOM';

/** True when one of the country's group codes is DOM-TOM. */
export function isDomTomCountry(countryGroupCodes: readonly string[] | null | undefined): boolean {
  return (countryGroupCodes ?? []).includes(DOM_TOM_COUNTRY_GROUP_CODE);
}

/**
 * `l10n_fr.fr_and_mc_and_drom` (odoo-old/addons/l10n_fr/data/res_country_data.xml:9-22),
 * the country group of the domestic French fiscal position.
 */
export const FR_AND_MC_AND_DROM_COUNTRY_XMLIDS = [
  'base.fr',
  'base.mc',
  'base.gf',
  'base.gp',
  'base.mq',
  'base.re',
  'base.yt',
] as const;

/**
 * `l10n_fr_account.europe_vat_without_mc`
 * (l10n_fr_account/data/account_data.xml:5-25): the EU VAT country group
 * without Monaco, with the Spanish and Dutch states excluded from the group.
 */
export const EU_VAT_WITHOUT_MONACO = {
  name: 'European Union VAT (Without Monaco)',
  code: 'EU-VAT-no-mc',
  countryXmlids: [
    'base.at',
    'base.be',
    'base.bg',
    'base.hr',
    'base.cy',
    'base.cz',
    'base.dk',
    'base.ee',
    'base.fi',
    'base.fr',
    'base.de',
    'base.gr',
    'base.hu',
    'base.ie',
    'base.it',
    'base.lv',
    'base.lt',
    'base.lu',
    'base.mt',
    'base.nl',
    'base.pl',
    'base.pt',
    'base.ro',
    'base.sk',
    'base.si',
    'base.es',
    'base.se',
  ],
  excludedStateXmlids: [
    'base.state_es_ce',
    'base.state_es_ml',
    'base.state_es_tf',
    'base.state_es_gc',
    'base.state_nl_bq1',
    'base.state_nl_bq2',
    'base.state_nl_bq3',
  ],
} as const;
