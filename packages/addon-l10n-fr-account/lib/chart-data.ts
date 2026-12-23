/**
 * Small chart data records of l10n_fr_account as pure values.
 *
 * Sources: odoo-old/addons/l10n_fr_account/data/template/account.tax.group-fr.csv,
 * account.fiscal.position-fr.csv and data/account_chart_template_data.xml:3-13.
 * The CSV rows are transcribed with their Odoo field values; ORM loading is
 * not ported.
 */

/** A translated label: en_US msgid plus the fr_FR translation when it differs. */
export interface FrTranslatedText {
  readonly en_US: string;
  readonly fr_FR?: string;
}

function translated(en: string, fr: string): FrTranslatedText {
  return en === fr ? { en_US: en } : { en_US: en, fr_FR: fr };
}

/** One `account.tax.group` row. */
export interface FrTaxGroupRow {
  readonly xmlid: string;
  readonly name: FrTranslatedText;
  readonly countryXmlid: string;
}

/** The 6 VAT groups (account.tax.group-fr.csv:2-7). */
export const FR_TAX_GROUPS: readonly FrTaxGroupRow[] = [
  { xmlid: 'tax_group_tva_0', name: translated('VAT 0%', 'TVA 0%'), countryXmlid: 'base.fr' },
  { xmlid: 'tax_group_tva_20', name: translated('VAT 20%', 'TVA 20%'), countryXmlid: 'base.fr' },
  { xmlid: 'tax_group_tva_85', name: translated('VAT 8.5%', 'TVA 8,5%'), countryXmlid: 'base.fr' },
  { xmlid: 'tax_group_tva_55', name: translated('VAT 5.5%', 'TVA 5,5%'), countryXmlid: 'base.fr' },
  { xmlid: 'tax_group_tva_10', name: translated('VAT 10%', 'TVA 10%'), countryXmlid: 'base.fr' },
  { xmlid: 'tax_group_tva_21', name: translated('VAT 2.1%', 'TVA 2,1%'), countryXmlid: 'base.fr' },
];

/** One `account.fiscal.position` template row. */
export interface FrFiscalPositionRow {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: FrTranslatedText;
  readonly autoApply: boolean;
  readonly vatRequired: boolean;
  readonly countryXmlid: string | null;
  readonly countryGroupXmlid: string | null;
  readonly active: boolean;
}

/** The 10 fiscal positions (account.fiscal.position-fr.csv:2-11), file order kept. */
export const FR_FISCAL_POSITIONS: readonly FrFiscalPositionRow[] = [
  {
    xmlid: 'fiscal_position_template_domestic',
    sequence: 10,
    name: translated(
      'Domestic - France and Monaco and Drom',
      'Domestique - France et Monaco et Drom',
    ),
    autoApply: true,
    vatRequired: false,
    countryXmlid: null,
    countryGroupXmlid: 'l10n_fr.fr_and_mc_and_drom',
    active: true,
  },
  {
    xmlid: 'fiscal_position_template_domestic_mc',
    sequence: 20,
    name: translated('Domestic - Monaco', 'Domestique - Monaco'),
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.mc',
    countryGroupXmlid: null,
    active: false,
  },
  {
    xmlid: 'fiscal_position_template_domestic_gf',
    sequence: 21,
    name: translated('Domestic - Guyana', 'Domestique - Guyane'),
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.gf',
    countryGroupXmlid: null,
    active: false,
  },
  {
    xmlid: 'fiscal_position_template_domestic_gp',
    sequence: 22,
    name: translated('Domestic - Guadeloupe', 'Domestique - Guadeloupe'),
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.gp',
    countryGroupXmlid: null,
    active: false,
  },
  {
    xmlid: 'fiscal_position_template_domestic_mq',
    sequence: 23,
    name: translated('Domestic - Martinique', 'Domestique - Martinique'),
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.mq',
    countryGroupXmlid: null,
    active: false,
  },
  {
    xmlid: 'fiscal_position_template_domestic_re',
    sequence: 24,
    name: translated('Domestic - Reunion', 'Domestique - Réunion'),
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.re',
    countryGroupXmlid: null,
    active: false,
  },
  {
    xmlid: 'fiscal_position_template_domestic_yt',
    sequence: 25,
    name: translated('Domestic - Mayotte', 'Domestique - Mayotte'),
    autoApply: true,
    vatRequired: false,
    countryXmlid: 'base.yt',
    countryGroupXmlid: null,
    active: false,
  },
  {
    xmlid: 'fiscal_position_template_intraeub2c',
    sequence: 40,
    name: translated('EU private', 'EU privé'),
    autoApply: true,
    vatRequired: false,
    countryXmlid: null,
    countryGroupXmlid: 'l10n_fr_account.europe_vat_without_mc',
    active: true,
  },
  {
    xmlid: 'fiscal_position_template_intraeub2b',
    sequence: 30,
    name: translated('Intra-EU B2B', 'Intra-EU B2B'),
    autoApply: true,
    vatRequired: true,
    countryXmlid: null,
    countryGroupXmlid: 'l10n_fr_account.europe_vat_without_mc',
    active: true,
  },
  {
    xmlid: 'fiscal_position_template_import_export',
    sequence: 50,
    name: translated(
      'Import/Export Outside Europe + DOM-TOM',
      'Import/Export Hors Europe + DOM-TOM',
    ),
    autoApply: true,
    vatRequired: false,
    countryXmlid: null,
    countryGroupXmlid: null,
    active: true,
  },
];

/** One `account.account.tag` row defined by the addon itself. */
export interface FrAccountTagRow {
  readonly xmlid: string;
  readonly name: FrTranslatedText;
  readonly applicability: 'accounts' | 'taxes';
}

/** The 2 account tags of account_chart_template_data.xml:3-13. */
export const FR_ACCOUNT_TAGS: readonly FrAccountTagRow[] = [
  {
    xmlid: 'account_fr_tag_salaires',
    name: translated('Salaries', 'Salaires'),
    applicability: 'accounts',
  },
  {
    xmlid: 'account_fr_tag_charges_sociales',
    name: translated('Social charges', 'Charges sociales'),
    applicability: 'accounts',
  },
];
