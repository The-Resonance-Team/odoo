// GQ VAT report line tree, transcribed from odoo-old (Odoo 20)
// addons/l10n_gq/data/account_tax_report_data.xml:22-222 at commit
// 67611077d3ee, in depth-first document order. Formulas are verbatim.
import { aggregation, taxTag, text, type GqReportLineNode } from './report-types';

export const LINE_NODES: readonly GqReportLineNode[] = [
  {
    xmlid: 'account_tax_report_line_gq_sales',
    code: 'GQ_SALES',
    name: text('Outgoing', 'De salida'),
    xmlHierarchyLevel: 0,
    expressions: [
      aggregation(
        'account_tax_report_line_gq_sales_base',
        'base',
        'GQ_TAXABLE_15.base + GQ_TAXABLE_30.base + GQ_TAXABLE_6.base + GQ_EXPORT.base + GQ_SALE_EXEMPT.base',
      ),
      aggregation(
        'account_tax_report_line_gq_sales_tax',
        'tax',
        'GQ_TAXABLE_15.tax + GQ_TAXABLE_30.tax + GQ_TAXABLE_6.tax',
      ),
    ],
    children: [
      {
        xmlid: 'account_tax_report_line_gq_sales_15',
        code: 'GQ_TAXABLE_15',
        name: text('Taxable operations at 15%', 'Operaciones imponibles al 15%'),
        expressions: [
          taxTag('account_tax_report_line_gq_sales_15_base', 'base', '-base_15'),
          taxTag('account_tax_report_line_gq_sales_15_tax', 'tax', '-tax_15'),
        ],
      },
      {
        xmlid: 'account_tax_report_line_gq_sales_30',
        code: 'GQ_TAXABLE_30',
        name: text('Taxable operations at 30%', 'Operaciones imponibles al 30%'),
        expressions: [
          taxTag('account_tax_report_line_gq_sales_30_base', 'base', '-base_30'),
          taxTag('account_tax_report_line_gq_sales_30_tax', 'tax', '-tax_30'),
        ],
      },
      {
        xmlid: 'account_tax_report_line_gq_sales_6',
        code: 'GQ_TAXABLE_6',
        name: text('Taxable operations at 6%', 'Operaciones imponibles al 6%'),
        expressions: [
          taxTag('account_tax_report_line_gq_sales_6_base', 'base', '-base_6'),
          taxTag('account_tax_report_line_gq_sales_6_tax', 'tax', '-tax_6'),
        ],
      },
      {
        xmlid: 'account_tax_report_line_gq_sales_export',
        code: 'GQ_EXPORT',
        name: text('Export', 'Exportación'),
        expressions: [taxTag('account_tax_report_line_gq_sales_export_base', 'base', '-export')],
      },
      {
        xmlid: 'account_tax_report_line_gq_sales_exempt',
        code: 'GQ_SALE_EXEMPT',
        name: text('Exempt', 'Exentas'),
        expressions: [
          taxTag('account_tax_report_line_gq_sales_exempt_base', 'base', '-sale_exempt'),
        ],
      },
    ],
  },
  {
    xmlid: 'account_tax_report_line_gq_purchases',
    code: 'GQ_VAT_DEDUCT',
    name: text('Incoming', 'De entrada'),
    xmlHierarchyLevel: 0,
    expressions: [
      aggregation(
        'account_tax_report_line_gq_purchases_base',
        'base',
        'GQ_PURC_TAXABLE.base + GQ_IMPORT.base + GQ_PURC_EXEMPT.base',
      ),
      aggregation('account_tax_report_line_gq_purchase_tax', 'tax', 'GQ_PURC_TAXABLE.tax'),
    ],
    children: [
      {
        xmlid: 'account_tax_report_line_gq_purchases_taxable',
        code: 'GQ_PURC_TAXABLE',
        name: text('Taxable', 'Imponible'),
        expressions: [
          taxTag('account_tax_report_line_gq_purchases_taxable_base', 'base', 'purc_base'),
          taxTag('account_tax_report_line_gq_purchases_taxable_tax', 'tax', 'purc_tax'),
        ],
      },
      {
        xmlid: 'account_tax_report_line_gq_purchases_import',
        code: 'GQ_IMPORT',
        name: text('Import', 'Importación'),
        expressions: [
          taxTag('account_tax_report_line_gq_purchases_import_base', 'base', 'import_base'),
          taxTag('account_tax_report_line_gq_purchases_import_tax', 'tax', 'import_tax'),
        ],
      },
      {
        xmlid: 'account_tax_report_line_gq_purchases_exempt',
        code: 'GQ_PURC_EXEMPT',
        name: text('Exempt', 'Exentas'),
        expressions: [
          taxTag('account_tax_report_line_gq_purchases_exempt_base', 'base', 'purc_exempt'),
        ],
      },
    ],
  },
  {
    xmlid: 'account_tax_report_line_gq_net',
    code: 'GQ_NET',
    name: text('Net VAT', 'Neto IVA'),
    xmlHierarchyLevel: 0,
    expressions: [
      aggregation(
        'account_tax_report_line_gq_net_tag',
        'tax',
        'GQ_VAT_CREDIT.tax + GQ_VAT_TO_PAY.tax',
      ),
    ],
    children: [
      {
        xmlid: 'account_tax_report_line_gq_credit',
        code: 'GQ_VAT_CREDIT',
        name: text('VAT Credit', 'Credito IVA'),
        expressions: [
          aggregation(
            'account_tax_report_line_gq_credit_tax',
            'tax',
            'GQ_VAT_DEDUCT.tax - GQ_SALES.tax',
            'if_above(EUR(0))',
          ),
        ],
      },
      {
        xmlid: 'account_tax_report_line_gq_to_pay',
        code: 'GQ_VAT_TO_PAY',
        name: text('VAT to pay', 'IVA a pagar'),
        expressions: [
          aggregation(
            'account_tax_report_line_gq_to_pay_tax',
            'tax',
            'GQ_SALES.tax - GQ_VAT_DEDUCT.tax',
            'if_above(EUR(0))',
          ),
        ],
      },
    ],
  },
];
