import type { TdRepartitionLine, TdTax } from './types';

/**
 * account.tax rows of l10n_td/data/template/account.tax-td_syscebnl.csv
 * (33 lines), the SYSCEBNL chart for associations.
 *
 * Same row layout as the TD company chart: each tax has four repartition
 * lines, and `factor_percent` is empty everywhere (default 100,
 * account/models/account_tax.py:5220-5225).
 */

const baseLine = (
  documentType: 'invoice' | 'refund',
  ...tagNames: string[]
): TdRepartitionLine => ({
  repartitionType: 'base',
  documentType,
  accountXmlid: null,
  tagNames,
});

const taxLine = (
  documentType: 'invoice' | 'refund',
  tagNames: readonly string[],
  accountXmlid: string | null = null,
): TdRepartitionLine => ({ repartitionType: 'tax', documentType, accountXmlid, tagNames });

const percentTax = (
  xmlid: string,
  name: string,
  amount: string,
  typeTaxUse: 'sale' | 'purchase',
  taxGroupXmlid: string,
  fiscalPositionXmlid: string,
  repartitionLines: readonly TdRepartitionLine[],
): TdTax => ({
  xmlid,
  name: { en_US: name },
  description: null,
  amount,
  amountType: 'percent',
  typeTaxUse,
  taxGroupXmlid,
  fiscalPositionXmlids: [fiscalPositionXmlid],
  originalTaxXmlids: [],
  repartitionLines,
});

const zeroTax = (
  xmlid: string,
  description: string,
  descriptionFr: string,
  typeTaxUse: 'sale' | 'purchase',
  fiscalPositionXmlid: string,
  originalTaxXmlids: readonly string[],
  baseTag: string,
): TdTax => ({
  xmlid,
  name: { en_US: '0% EX' },
  description: { en_US: description, fr_FR: descriptionFr },
  amount: '0.0',
  amountType: 'percent',
  typeTaxUse,
  taxGroupXmlid: 'syscebnl_tax_group_0',
  fiscalPositionXmlids: [fiscalPositionXmlid],
  originalTaxXmlids,
  repartitionLines: [
    baseLine('invoice', baseTag),
    taxLine('invoice', []),
    baseLine('refund', baseTag),
    taxLine('refund', []),
  ],
});

const exemptTax = (xmlid: string, typeTaxUse: 'sale' | 'purchase', baseTag: string): TdTax => ({
  xmlid,
  name: { en_US: '0%' },
  description: { en_US: '0% (exempt)', fr_FR: '0% (exonéré)' },
  amount: '0.0',
  amountType: 'percent',
  typeTaxUse,
  taxGroupXmlid: 'syscebnl_tax_group_0',
  fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
  originalTaxXmlids: [],
  repartitionLines: [
    baseLine('invoice', baseTag),
    taxLine('invoice', []),
    baseLine('refund', baseTag),
    taxLine('refund', []),
  ],
});

export const TD_SYSCEBNL_TAXES: readonly TdTax[] = [
  percentTax(
    'syscebnl_tva_sale_18',
    '18%',
    '18.0',
    'sale',
    'syscebnl_tax_group_18',
    'syscebnl_fiscal_position_template_1',
    [
      baseLine('invoice', 'base_18'),
      taxLine('invoice', ['tax_18'], 'syscebnl_443'),
      baseLine('refund', 'base_18'),
      taxLine('refund', ['tax_18'], 'syscebnl_443'),
    ],
  ),
  percentTax(
    'syscebnl_tva_purchase_18',
    '18%',
    '18.0',
    'purchase',
    'syscebnl_tax_group_18',
    'syscebnl_fiscal_position_template_1',
    [
      baseLine('invoice', 'purc_base'),
      taxLine('invoice', ['purc_tax'], 'syscebnl_445'),
      baseLine('refund', 'purc_base'),
      taxLine('refund', ['purc_tax'], 'syscebnl_445'),
    ],
  ),
  percentTax(
    'syscebnl_tva_sale_9',
    '9%',
    '9.0',
    'sale',
    'syscebnl_tax_group_9',
    'syscebnl_fiscal_position_template_1',
    [
      baseLine('invoice', 'base_9'),
      taxLine('invoice', ['tax_9'], 'syscebnl_443'),
      baseLine('refund', 'base_9'),
      taxLine('refund', ['tax_9'], 'syscebnl_443'),
    ],
  ),
  percentTax(
    'syscebnl_tva_purchase_9',
    '9%',
    '9.0',
    'purchase',
    'syscebnl_tax_group_9',
    'syscebnl_fiscal_position_template_1',
    [
      baseLine('invoice', 'purc_base'),
      taxLine('invoice', ['purc_tax'], 'syscebnl_445'),
      baseLine('refund', 'purc_base'),
      taxLine('refund', ['purc_tax'], 'syscebnl_445'),
    ],
  ),
  zeroTax(
    'syscebnl_tva_export_0',
    '0% (export)',
    '0% (exportation)',
    'sale',
    'syscebnl_fiscal_position_template_2',
    ['syscebnl_tva_sale_9', 'syscebnl_tva_sale_18'],
    'export',
  ),
  zeroTax(
    'syscebnl_tva_import_0',
    '0% (import)',
    '0% (importation)',
    'purchase',
    'syscebnl_fiscal_position_template_2',
    ['syscebnl_tva_purchase_18', 'syscebnl_tva_purchase_9'],
    'import_base',
  ),
  exemptTax('syscebnl_tva_exempt_0', 'sale', 'sale_exempt'),
  exemptTax('syscebnl_tva_purchase_exempt_0', 'purchase', 'purc_exempt'),
];
