import { defineTax, fourLines } from './tax-definition';
import type { KmTax } from './types';

/**
 * The `account.tax` rows of the km_syscebnl chart.
 *
 * Provenance: l10n_km/data/template/account.tax-km_syscebnl.csv:2-33. It
 * mirrors the km chart with SYSCEBNL tax groups and `syscebnl_443` (VAT
 * collected) as the tax account. The tax tags are the same unprefixed names as
 * in the km chart (base_25, km_export, km_exempt, ...): the tags come from the
 * shared Comoros VAT report (data/account_tax_report_data.xml), not from the
 * chart. The 0% export/exempt rows leave `amount_type` empty, so the field
 * default `percent` applies (account_tax.py:67).
 */
export const KM_SYSCEBNL_TAXES: readonly KmTax[] = [
  defineTax({
    xmlid: 'syscebnl_tva_sale_25',
    name: '25%',
    amount: 25,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_25',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: fourLines(['base_25'], ['tax_25'], 'syscebnl_443'),
  }),
  defineTax({
    xmlid: 'syscebnl_tva_sale_10',
    name: '10%',
    amount: 10,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_10',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: fourLines(['base_10'], ['tax_10'], 'syscebnl_443'),
  }),
  defineTax({
    xmlid: 'syscebnl_tva_sale_7_5',
    name: '7.5%',
    amount: 7.5,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_7_5',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: fourLines(['base_7_5'], ['tax_7_5'], 'syscebnl_443'),
  }),
  defineTax({
    xmlid: 'syscebnl_tva_sale_5',
    name: '5%',
    amount: 5,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_5',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: fourLines(['base_5'], ['tax_5'], 'syscebnl_443'),
  }),
  defineTax({
    xmlid: 'syscebnl_tva_sale_3',
    name: '3%',
    amount: 3,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_3',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: fourLines(['base_3'], ['tax_3'], 'syscebnl_443'),
  }),
  defineTax({
    xmlid: 'syscebnl_tva_purchase',
    name: '0%',
    amount: 0,
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: fourLines([], []),
  }),
  defineTax({
    xmlid: 'syscebnl_tva_export_0',
    name: '0% EX',
    description: { en_US: '0% (export)', fr: '0% (exportation)' },
    amount: 0,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_2'],
    originalTaxXmlids: [
      'syscebnl_tva_sale_3',
      'syscebnl_tva_sale_5',
      'syscebnl_tva_sale_7_5',
      'syscebnl_tva_sale_25',
      'syscebnl_tva_sale_10',
    ],
    repartitionLines: fourLines(['km_export'], []),
  }),
  defineTax({
    xmlid: 'syscebnl_tva_exempt_0',
    name: '0%',
    description: { en_US: '0% (exempt)', fr: '0% (exonéré)' },
    amount: 0,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: fourLines(['km_exempt'], []),
  }),
];
