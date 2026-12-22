import { defineTax, fourLines } from './tax-definition';
import type { KmTax } from './types';

/**
 * The `account.tax` rows of the km chart.
 *
 * Provenance: l10n_km/data/template/account.tax-km.csv:2-33. Rates are
 * percentages in the Odoo Float digits (16,4); every value here is exact.
 * Sale taxes post their tax lines on `pcg_4431` (VAT collected) from the
 * SYSCOHADA parent chart, and the export/exempt taxes carry no tax amount.
 * The 0% export and exempt rows leave `amount_type` empty, so the field
 * default `percent` applies (account_tax.py:67).
 */
export const KM_TAXES: readonly KmTax[] = [
  defineTax({
    xmlid: 'tva_sale_25',
    name: '25%',
    amount: 25,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_25',
    fiscalPositionXmlids: ['fiscal_position_template_1'],
    repartitionLines: fourLines(['base_25'], ['tax_25'], 'pcg_4431'),
  }),
  defineTax({
    xmlid: 'tva_sale_10',
    name: '10%',
    amount: 10,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_10',
    fiscalPositionXmlids: ['fiscal_position_template_1'],
    repartitionLines: fourLines(['base_10'], ['tax_10'], 'pcg_4431'),
  }),
  defineTax({
    xmlid: 'tva_sale_7_5',
    name: '7.5%',
    amount: 7.5,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_7_5',
    fiscalPositionXmlids: ['fiscal_position_template_1'],
    repartitionLines: fourLines(['base_7_5'], ['tax_7_5'], 'pcg_4431'),
  }),
  defineTax({
    xmlid: 'tva_sale_5',
    name: '5%',
    amount: 5,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_5',
    fiscalPositionXmlids: ['fiscal_position_template_1'],
    repartitionLines: fourLines(['base_5'], ['tax_5'], 'pcg_4431'),
  }),
  defineTax({
    xmlid: 'tva_sale_3',
    name: '3%',
    amount: 3,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_3',
    fiscalPositionXmlids: ['fiscal_position_template_1'],
    repartitionLines: fourLines(['base_3'], ['tax_3'], 'pcg_4431'),
  }),
  defineTax({
    xmlid: 'tva_purchase',
    name: '0%',
    amount: 0,
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'tax_group_0',
    fiscalPositionXmlids: ['fiscal_position_template_1'],
    repartitionLines: fourLines([], []),
  }),
  defineTax({
    xmlid: 'tva_export_0',
    name: '0% EX',
    description: { en_US: '0% (export)', fr: '0% (exportation)' },
    amount: 0,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_0',
    fiscalPositionXmlids: ['fiscal_position_template_2'],
    originalTaxXmlids: ['tva_sale_5', 'tva_sale_25', 'tva_sale_3', 'tva_sale_7_5', 'tva_sale_10'],
    repartitionLines: fourLines(['km_export'], []),
  }),
  defineTax({
    xmlid: 'tva_exempt_0',
    name: '0%',
    description: { en_US: '0% (exempt)', fr: '0% (exonéré)' },
    amount: 0,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'tax_group_0',
    fiscalPositionXmlids: ['fiscal_position_template_1'],
    repartitionLines: fourLines(['km_exempt'], []),
  }),
];
