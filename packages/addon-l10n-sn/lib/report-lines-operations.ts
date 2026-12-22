import { expr, line, text } from './report-row';
import type { SnRawReportLine } from './report-types';

/**
 * The operations half of the Senegal VAT report line tree, in document order:
 * the total, its six taxable-base children and the two taxable-rate children
 * (l10n_sn/data/account_tax_report_data.xml:23-150).
 */
export const SN_OPERATIONS_REPORT_LINES: readonly SnRawReportLine[] = [
  // account_tax_report_line_sn_operations, XML :23-38
  line(
    'account_tax_report_line_sn_operations',
    'SN_OPE',
    text('Total amount of operations', 'Montant total des opérations'),
    null,
    [
      expr(
        'account_tax_report_line_sn_operations_base',
        'base',
        'aggregation',
        'SN_Export.base + SN_NON_TAXED.base + SN_SUSPENSION.base + SN_EXEMPT.base + SN_SELF.base + SN_TAXABLE.base',
      ),
      expr('account_tax_report_line_sn_operations_tax', 'tax', 'aggregation', 'SN_TAXABLE.tax'),
    ],
  ),
  // account_tax_report_line_sn_exportation, XML :40-50
  line(
    'account_tax_report_line_sn_exportation',
    'SN_Export',
    text('Exportations', "Affaires à l'exportation"),
    'account_tax_report_line_sn_operations',
    [expr('account_tax_report_line_sn_exportation_base', 'base', 'tax_tags', '-export')],
  ),
  // account_tax_report_line_sn_non_taxed, XML :52-62
  line(
    'account_tax_report_line_sn_non_taxed',
    'SN_NON_TAXED',
    text('Non Taxed Domestic Operation', "Affaires réalisées à l'intérieur non taxées"),
    'account_tax_report_line_sn_operations',
    [expr('account_tax_report_line_sn_non_taxed_base', 'base', 'tax_tags', '-non_taxed')],
  ),
  // account_tax_report_line_sn_suspension, XML :64-74
  line(
    'account_tax_report_line_sn_suspension',
    'SN_SUSPENSION',
    text('Operation done under suspension of VAT', 'Affaires réalisées en suspension de la TVA'),
    'account_tax_report_line_sn_operations',
    [expr('account_tax_report_line_sn_suspension_base', 'base', 'tax_tags', 'suspension')],
  ),
  // account_tax_report_line_sn_exempt, XML :76-86
  line(
    'account_tax_report_line_sn_exempt',
    'SN_EXEMPT',
    text('Operations exempted', 'Affaires non soumises à la TVA'),
    'account_tax_report_line_sn_operations',
    [expr('account_tax_report_line_sn_exempt_base', 'base', 'tax_tags', '-sale_exempt')],
  ),
  // account_tax_report_line_sn_self_delivery, XML :88-98
  line(
    'account_tax_report_line_sn_self_delivery',
    'SN_SELF',
    text('Self delivery or service', 'Prélèvements et livraisons ou prestations à soi-même'),
    'account_tax_report_line_sn_operations',
    [expr('account_tax_report_line_sn_self_delivery_base', 'base', 'tax_tags', '-sale_self')],
  ),
  // account_tax_report_line_sn_taxable, XML :100-152
  line(
    'account_tax_report_line_sn_taxable',
    'SN_TAXABLE',
    text('Taxable operations', 'Opérations tasables'),
    'account_tax_report_line_sn_operations',
    [
      expr(
        'account_tax_report_line_sn_taxable_base',
        'base',
        'aggregation',
        'SN_TAXABLE_18.base + SN_TAXABLE_10.base',
      ),
      expr(
        'account_tax_report_line_sn_taxable_tax',
        'tax',
        'aggregation',
        'SN_TAXABLE_18.tax + SN_TAXABLE_10.tax',
      ),
    ],
  ),
  // account_tax_report_line_sn_taxable_18, XML :117-132
  line(
    'account_tax_report_line_sn_taxable_18',
    'SN_TAXABLE_18',
    text('Taxable - normal rate', 'TVA - taux normal'),
    'account_tax_report_line_sn_taxable',
    [
      expr('account_tax_report_line_sn_taxable_18_base', 'base', 'tax_tags', '-base_sale_18'),
      expr('account_tax_report_line_sn_taxable_18_tax', 'tax', 'tax_tags', '-tax_sale_18'),
    ],
  ),
  // account_tax_report_line_sn_taxable_10, XML :134-150
  line(
    'account_tax_report_line_sn_taxable_10',
    'SN_TAXABLE_10',
    text('Taxable - reduced rate', 'TVA - taux réduit'),
    'account_tax_report_line_sn_taxable',
    [
      expr('account_tax_report_line_sn_taxable_10_base', 'base', 'tax_tags', '-base_sale_10'),
      expr('account_tax_report_line_sn_taxable_10_tax', 'tax', 'tax_tags', '-tax_sale_10'),
    ],
  ),
];
