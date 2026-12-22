import type { TdRepartitionLine, TdTax } from './types';

/**
 * account.tax rows of l10n_td/data/template/account.tax-td.csv (33 lines).
 *
 * The CSV lists each tax on its first line and the remaining three
 * repartition lines on unnamed continuation rows; every tax here therefore has
 * four repartition lines (invoice base, invoice tax, refund base, refund
 * tax). `factor_percent` is empty in every row and is left out: Odoo's
 * account.tax.repartition.line defaults it to 100
 * (account/models/account_tax.py:5220-5225).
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
  taxGroupXmlid: 'tax_group_0',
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
  taxGroupXmlid: 'tax_group_0',
  fiscalPositionXmlids: ['fiscal_position_template_1'],
  originalTaxXmlids: [],
  repartitionLines: [
    baseLine('invoice', baseTag),
    taxLine('invoice', []),
    baseLine('refund', baseTag),
    taxLine('refund', []),
  ],
});

export const TD_TAXES: readonly TdTax[] = [
  percentTax('tva_sale_18', '18%', '18.0', 'sale', 'tax_group_18', 'fiscal_position_template_1', [
    baseLine('invoice', 'base_18'),
    taxLine('invoice', ['tax_18'], 'pcg_4431'),
    baseLine('refund', 'base_18'),
    taxLine('refund', ['tax_18'], 'pcg_4431'),
  ]),
  percentTax(
    'tva_purchase_18',
    '18%',
    '18.0',
    'purchase',
    'tax_group_18',
    'fiscal_position_template_1',
    [
      baseLine('invoice', 'purc_base'),
      taxLine('invoice', ['purc_tax'], 'pcg_4452'),
      baseLine('refund', 'purc_base'),
      taxLine('refund', ['purc_tax'], 'pcg_4452'),
    ],
  ),
  percentTax('tva_sale_9', '9%', '9.0', 'sale', 'tax_group_9', 'fiscal_position_template_1', [
    baseLine('invoice', 'base_9'),
    taxLine('invoice', ['tax_9'], 'pcg_4431'),
    baseLine('refund', 'base_9'),
    taxLine('refund', ['tax_9'], 'pcg_4431'),
  ]),
  percentTax(
    'tva_purchase_9',
    '9%',
    '9.0',
    'purchase',
    'tax_group_9',
    'fiscal_position_template_1',
    [
      baseLine('invoice', 'purc_base'),
      taxLine('invoice', ['purc_tax'], 'pcg_4452'),
      baseLine('refund', 'purc_base'),
      taxLine('refund', ['purc_tax'], 'pcg_4452'),
    ],
  ),
  zeroTax(
    'tva_export_0',
    '0% (export)',
    '0% (exportation)',
    'sale',
    'fiscal_position_template_2',
    ['tva_sale_9', 'tva_sale_18'],
    'export',
  ),
  zeroTax(
    'tva_import_0',
    '0% (import)',
    '0% (importation)',
    'purchase',
    'fiscal_position_template_2',
    ['tva_purchase_9', 'tva_purchase_18'],
    'import_base',
  ),
  exemptTax('tva_exempt_0', 'sale', 'sale_exempt'),
  exemptTax('tva_purchase_exempt_0', 'purchase', 'purc_exempt'),
];
