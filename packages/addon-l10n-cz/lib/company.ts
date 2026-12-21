// Pure port of the Czech res.company helpers and country settings.
//
// Source: odoo-old/addons/l10n_cz/models/res_company.py (Odoo 20 @
// 67611077d3ee), data/res_country_data.xml, and the invoice/report display
// decisions of views/report_invoice.xml and views/report_template.xml. ORM
// fields and views stay out of scope.

/**
 * What l10n_cz changes on `base.cz` (data/res_country_data.xml:3-6):
 * `enforce_cities` on and the Czech address form. `addressViewXmlid` is the
 * view the country points at; the view itself is not ported.
 */
export interface CzCountrySettings {
  readonly code: 'CZ';
  readonly enforceCities: boolean;
  readonly addressViewXmlid: string;
}

export const CZ_COUNTRY_SETTINGS: CzCountrySettings = {
  code: 'CZ',
  enforceCities: true,
  addressViewXmlid: 'l10n_cz.cz_partner_address_form',
};

/** One option of `l10n_cz_economic_activity_code`. */
export interface CzEconomicActivityCode {
  readonly value: string;
  readonly label: string;
}

/**
 * The `l10n_cz_economic_activity_code` selection (res_company.py:14-68), in
 * source order. The Odoo list stops at 32000 "Aquaculture"; it is not the full
 * CZ-NACE classification.
 */
export const CZ_ECONOMIC_ACTIVITY_CODES: readonly CzEconomicActivityCode[] = [
  { value: '10000', label: 'Plant and animal production, game management and related activities' },
  { value: '11000', label: 'Cultivation of non-permanent crops' },
  { value: '11100', label: 'Cultivation of cereals (except rice), legumes and oil seeds' },
  { value: '11200', label: 'Cultivation of rice' },
  { value: '11300', label: 'Cultivation of vegetables and melons, roots and tubers' },
  { value: '11400', label: 'Cultivation of sugar cane' },
  { value: '11500', label: 'Cultivation of tobacco' },
  { value: '11600', label: 'Cultivation of fibre crops' },
  { value: '11900', label: 'Cultivation of other non-permanent crops' },
  { value: '12000', label: 'Cultivation of permanent crops' },
  { value: '12100', label: 'Cultivation of wine grapes' },
  { value: '12200', label: 'Cultivation of tropical and subtropical fruit' },
  { value: '12300', label: 'Cultivation of citrus fruit' },
  { value: '12400', label: 'Cultivation of pome and stone fruit' },
  { value: '12500', label: 'Cultivation of other tree and bush fruit and nuts' },
  { value: '12600', label: 'Cultivation of oil fruits' },
  { value: '12700', label: 'Cultivation of beverage crops' },
  { value: '12800', label: 'Cultivation of spices, aromatic, medicinal and pharmaceutical plants' },
  { value: '12900', label: 'Cultivation of other permanent crops' },
  { value: '13000', label: 'Plant propagation' },
  { value: '14000', label: 'Animal production' },
  { value: '14100', label: 'Raising of dairy cattle' },
  { value: '14200', label: 'Raising of other cattle' },
  { value: '14300', label: 'Raising of horses and other equines' },
  { value: '14400', label: 'Raising of camels and camelids' },
  { value: '14500', label: 'Raising of sheep and goats' },
  { value: '14600', label: 'Raising of pigs' },
  { value: '14700', label: 'Raising of poultry' },
  { value: '14900', label: 'Raising of other animals' },
  { value: '14910', label: 'Raising of small farm animals' },
  { value: '14920', label: 'Raising of fur animals' },
  { value: '14930', label: 'Raising of pet animals' },
  { value: '14990', label: 'Raising of other animals, n.e.c.' },
  { value: '15000', label: 'Mixed farming' },
  { value: '16000', label: 'Support activities for agriculture and post-harvest activities' },
  { value: '16100', label: 'Support activities for crop production' },
  { value: '16200', label: 'Support activities for animal production' },
  { value: '16300', label: 'Post-harvest activities' },
  { value: '16400', label: 'Seed processing for propagation' },
  { value: '17000', label: 'Hunting and trapping of wild animals and related activities' },
  { value: '20000', label: 'Forestry and logging' },
  { value: '21000', label: 'Forest management and other forestry activities' },
  { value: '22000', label: 'Logging' },
  { value: '23000', label: 'Gathering of wild-growing non-wood products and materials' },
  { value: '24000', label: 'Support activities for forestry' },
  { value: '30000', label: 'Fishing and aquaculture' },
  { value: '31000', label: 'Fishing' },
  { value: '31100', label: 'Marine fishing' },
  { value: '31200', label: 'Freshwater fishing' },
  { value: '32000', label: 'Aquaculture' },
];

/**
 * `_compute_l10n_cz_relationship_person_authorized` (res_company.py:85-91):
 * the authorized person's `function`, or null when nobody is authorized.
 */
export function czRelationshipPersonAuthorized(
  person: { readonly function: string | null } | null,
): string | null {
  return person ? person.function : null;
}

/**
 * The "Company ID" block of the invoice report (views/report_invoice.xml:6-24):
 * shown when the partner has a CZ_EN identifier and the company is Czech.
 * The identifier itself is read from res.partner.additional_identifiers; its
 * validation belongs to base, not l10n_cz.
 */
export function czCompanyIdVisible(input: {
  readonly partnerIdentification: string | null;
  readonly companyCountryCode: string | null;
}): boolean {
  return Boolean(input.partnerIdentification) && input.companyCountryCode === 'CZ';
}

/**
 * The trade-registry line of the invoice report (views/report_invoice.xml:27-30):
 * shown when the company has a trade registry value and is Czech.
 */
export function czTradeRegistryVisible(input: {
  readonly tradeRegistry: string | null;
  readonly companyCountryCode: string | null;
}): boolean {
  return Boolean(input.tradeRegistry) && input.companyCountryCode === 'CZ';
}

/**
 * The external-layout company identifier (views/report_template.xml:3-22):
 * shown when the company partner has a CZ_EN identifier and the company's
 * fiscal country is Czech.
 */
export function czExternalLayoutCompanyIdVisible(input: {
  readonly partnerIdentification: string | null;
  readonly accountFiscalCountryCode: string | null;
}): boolean {
  return Boolean(input.partnerIdentification) && input.accountFiscalCountryCode === 'CZ';
}
