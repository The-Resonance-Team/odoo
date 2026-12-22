import { tax, vatRepartitions, type SnTaxBundleRow } from './tax-types';

/**
 * Senegal association taxes (chart `sn_syscebnl`), transcribed from
 * l10n_sn/data/template/account.tax-sn_syscebnl.csv (41 lines: 10 taxes and
 * 40 repartition lines).
 *
 * The csv's `id` is kept unprefixed; Odoo prefixes tax and tax-group xmlids
 * with the chart template code at load time (chart_template.py:1131-1140), so
 * the database xmlid is `sn_syscebnl_<xmlid>`. The repartition accounts
 * (`syscebnl_443`, `syscebnl_445`) belong to the l10n_syscohada chart.
 */
export const SN_SYSCEBNL_TAXES: readonly SnTaxBundleRow[] = [
  tax({
    xmlid: 'syscebnl_tva_sale_18',
    name: { en_US: '18%' },
    amount: '18.0',
    amountType: 'percent',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_18',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions('syscebnl_443', 'base_sale_18', 'tax_sale_18'),
  }),
  tax({
    xmlid: 'syscebnl_tva_purchase_18',
    name: { en_US: '18%' },
    amount: '18.0',
    amountType: 'percent',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'syscebnl_tax_group_18',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions('syscebnl_445', 'base_purchase', 'tax_purchase'),
  }),
  tax({
    xmlid: 'syscebnl_tva_sale_10',
    name: { en_US: '10%' },
    amount: '10.0',
    amountType: 'percent',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_10',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions('syscebnl_443', 'base_sale_10', 'tax_sale_10'),
  }),
  tax({
    xmlid: 'syscebnl_tva_purchase_10',
    name: { en_US: '10%' },
    amount: '10.0',
    amountType: 'percent',
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'syscebnl_tax_group_10',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions('syscebnl_445', 'base_purchase', 'tax_purchase'),
  }),
  tax({
    xmlid: 'syscebnl_tva_export_0',
    name: { en_US: '0% EX' },
    description: { en_US: '0% (export)' },
    amount: '0.0',
    amountType: null,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_2'],
    originalTaxXmlids: ['syscebnl_tva_sale_10', 'syscebnl_tva_sale_18'],
    repartitionLines: vatRepartitions(null, 'export', null),
  }),
  tax({
    xmlid: 'syscebnl_tva_import_0',
    name: { en_US: '0% EX' },
    description: { en_US: '0% (import)' },
    amount: '0.0',
    amountType: null,
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_2'],
    originalTaxXmlids: ['syscebnl_tva_purchase_18', 'syscebnl_tva_purchase_10'],
    repartitionLines: vatRepartitions(null, null, null),
  }),
  tax({
    xmlid: 'syscebnl_tva_exempt_0',
    name: { en_US: '0%' },
    description: { en_US: '0% (exempt)' },
    amount: '0.0',
    amountType: null,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions(null, 'sale_exempt', null),
  }),
  tax({
    xmlid: 'syscebnl_tva_non_impos_0',
    name: { en_US: '0% NT' },
    description: { en_US: '0% (non taxable)' },
    amount: '0.0',
    amountType: null,
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions(null, 'non_taxed', null),
  }),
  tax({
    xmlid: 'syscebnl_tva_sale_18_sd',
    name: { en_US: '0% SD', fr_FR: '0% Livraison à soi-meme' },
    description: { en_US: '0% Self Delivery', fr_FR: '0 LASM' },
    amount: '0.0',
    amountType: 'percent',
    typeTaxUse: 'sale',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions(null, 'sale_self', null),
  }),
  tax({
    xmlid: 'syscebnl_tva_purchase_exempt_0',
    name: { en_US: '0%' },
    description: { en_US: '0% (exempt)' },
    amount: '0.0',
    amountType: null,
    typeTaxUse: 'purchase',
    taxGroupXmlid: 'syscebnl_tax_group_0',
    fiscalPositionXmlids: ['syscebnl_fiscal_position_template_1'],
    repartitionLines: vatRepartitions(null, null, null),
  }),
];
