/**
 * Colombian partner identifiers of l10n_co.
 *
 * Ported from odoo-old/addons/l10n_co/tools/partner_identifiers.py
 * (Odoo 20 @67611077d3ee). The module registers additional identifiers on
 * res.partner; the metadata shape is base's
 * (odoo/addons/base/models/res_partner.py:1740-1790).
 */

/** DIAN code of a Colombian NIT (tax id). tools/partner_identifiers.py:6 */
export const CO_NIT_DIAN_CODE = '31';

/** DIAN code of a foreign-country NIT (VAT). tools/partner_identifiers.py:7 */
export const CO_FOREIGN_VAT_DIAN_CODE = '50';

/** DIAN code of any other foreign identification document. tools/partner_identifiers.py:8 */
export const CO_FOREIGN_ID_DIAN_CODE = '42';

/**
 * DIAN document code per identifier key. tools/partner_identifiers.py:10-20.
 * A key mapped here always wins over the category/country fallback.
 */
export const CO_DIAN_CODES: Readonly<Record<string, string>> = {
  CO_CC: '13',
  CO_CE: '22',
  CO_NIUP: '91',
  CO_PEP: '47',
  CO_PPT: '48',
  CO_RC: '11',
  CO_TE: '21',
  CO_TI: '12',
  PASSPORT: '41',
};

/**
 * Metadata of one additional identifier. `label` and `help` are the English
 * source strings of the `_lt()` calls; the addon's es_419 catalog
 * (i18n/es_419.po) is not ported.
 */
export interface CoIdentifierMetadata {
  readonly label: string;
  readonly help: string;
  /** base's identifier category: CN = citizen number. */
  readonly category: string;
  readonly countries: readonly string[];
}

/**
 * The additional identifiers l10n_co registers on res.partner.
 * tools/partner_identifiers.py:22-71. All eight are citizen numbers (CN)
 * restricted to Colombia.
 */
export const CO_ADDITIONAL_IDENTIFIERS_METADATA: Readonly<Record<string, CoIdentifierMetadata>> = {
  CO_CC: {
    label: 'Cédula de ciudadanía',
    help: 'Colombian citizenship ID card (Cédula de ciudadanía).',
    category: 'CN',
    countries: ['CO'],
  },
  CO_CE: {
    label: 'Cédula de extranjería',
    help: 'Colombian foreigner ID card (Cédula de extranjería).',
    category: 'CN',
    countries: ['CO'],
  },
  CO_NIUP: {
    label: 'NIUP',
    help: 'Número de Identificación Único Personal.',
    category: 'CN',
    countries: ['CO'],
  },
  CO_PEP: {
    label: 'PEP',
    help: 'Permiso Especial de Permanencia.',
    category: 'CN',
    countries: ['CO'],
  },
  CO_PPT: {
    label: 'PPT',
    help: 'Permiso por Protección Temporal.',
    category: 'CN',
    countries: ['CO'],
  },
  CO_RC: {
    label: 'Registro Civil',
    help: 'Colombian civil registration document (Registro Civil).',
    category: 'CN',
    countries: ['CO'],
  },
  CO_TE: {
    label: 'Tarjeta de extranjería',
    help: 'Colombian foreigner card (Tarjeta de extranjería).',
    category: 'CN',
    countries: ['CO'],
  },
  CO_TI: {
    label: 'Tarjeta de Identidad',
    help: 'Colombian identity card for minors (Tarjeta de Identidad).',
    category: 'CN',
    countries: ['CO'],
  },
};
