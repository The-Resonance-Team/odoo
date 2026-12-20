/**
 * France and DOM-TOM country helpers.
 *
 * Ported from Odoo 20 `l10n_fr` and `l10n_fr_account` (odoo-old):
 * - `_get_france_country_codes` and `_compute_is_france_country`
 *   (addons/l10n_fr/models/res_company.py:17-26)
 * - `_compute_l10n_fr_is_french` (addons/l10n_fr/models/res_partner.py:14-17)
 * - the `res.country.group` records (addons/l10n_fr/data/res_country_data.xml:4-24,
 *   addons/l10n_fr_account/data/account_data.xml:15-31)
 *
 * Recordsets, `country_code` fallback and ORM data loading are not modelled:
 * callers pass the country code they already resolved, and the groups are
 * plain data.
 */

/**
 * Every country code Odoo uses to represent France, including DOM-TOM.
 * Same order as the Odoo list (l10n_fr/models/res_company.py:26).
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

/**
 * `country_code in self._get_france_country_codes()`.
 *
 * Odoo stores an empty many2one as `False`; `null`/`undefined` map to that.
 */
export function isFranceCountryCode(code: string | null | undefined): boolean {
  return code != null && (FRANCE_COUNTRY_CODES as readonly string[]).includes(code);
}

/** `res.company.is_france_country` (l10n_fr/models/res_company.py:17-20). */
export function isFrenchCompanyCountry(code: string | null | undefined): boolean {
  return isFranceCountryCode(code);
}

/** `res.partner.l10n_fr_is_french` (l10n_fr/models/res_partner.py:14-17). */
export function isFrenchPartnerCountry(code: string | null | undefined): boolean {
  return isFranceCountryCode(code);
}

/** A `res.country.group` row as the data files define it. */
export interface FrCountryGroup {
  /** Odoo xmlid without the module prefix. */
  readonly xmlid: string;
  readonly name: string;
  readonly code: string;
  /** Country xmlids, in Odoo's declaration order. */
  readonly countryXmlids: readonly string[];
  /** State xmlids excluded from the group (empty unless Odoo sets them). */
  readonly excludedStateXmlids: readonly string[];
}

/** `l10n_fr.fr_and_mc` (l10n_fr/data/res_country_data.xml:4-8). */
export const FR_AND_MC_COUNTRY_GROUP: FrCountryGroup = {
  xmlid: 'fr_and_mc',
  name: 'France and Monaco',
  code: 'FR-MC',
  countryXmlids: ['base.fr', 'base.mc'],
  excludedStateXmlids: [],
};

/** `l10n_fr.fr_and_mc_and_drom` (l10n_fr/data/res_country_data.xml:10-24). */
export const FR_AND_MC_AND_DROM_COUNTRY_GROUP: FrCountryGroup = {
  xmlid: 'fr_and_mc_and_drom',
  name: 'France and Monaco and Drom',
  code: 'FR-MC-DROM',
  countryXmlids: ['base.fr', 'base.mc', 'base.gf', 'base.gp', 'base.mq', 'base.re', 'base.yt'],
  excludedStateXmlids: [],
};

/**
 * `l10n_fr_account.europe_vat_without_mc` (l10n_fr_account/data/account_data.xml:15-31):
 * the 27 EU member states minus Monaco, with the Canary Islands, Ceuta, Melilla and
 * the Dutch Caribbean islands excluded.
 */
export const EU_VAT_WITHOUT_MONACO_COUNTRY_GROUP: FrCountryGroup = {
  xmlid: 'europe_vat_without_mc',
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
};
