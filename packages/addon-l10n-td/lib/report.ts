import type { TdReportExpression, TdTaxReport } from './report-types';

/**
 * account.report structure of l10n_td/data/account_tax_report_data.xml
 * (lines 3-210): one report, two columns, twelve lines and eighteen
 * expressions. Only the fields the XML sets are recorded; Odoo defaults for
 * the rest are not claimed.
 *
 * The XML sets no sequence: the Odoo XML loader assigns 10, 20, ... from one
 * counter shared by every record with a sequence field in the file
 * (odoo/tools/convert.py:472-475, 661-666), so the report is 10, the columns
 * 20-30 and the lines 40-150 in document order.
 *
 * `hierarchyLevel` is the XML value 0 on the three level-0 lines; the children
 * get 3 from _compute_hierarchy_level (parent 0 + 3,
 * account/models/account_report.py:468-475).
 */

const aggregation = (
  xmlid: string,
  label: string,
  formula: string,
  subformula: string | null = null,
): TdReportExpression => ({ xmlid, label, engine: 'aggregation', formula, subformula });

const taxTags = (xmlid: string, label: string, formula: string): TdReportExpression => ({
  xmlid,
  label,
  engine: 'tax_tags',
  formula,
  subformula: null,
});

export const TD_TAX_REPORT: TdTaxReport = {
  // account_tax_report_td, lines 3-210.
  xmlid: 'account_tax_report_td',
  name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
  rootReportRef: 'account.generic_tax_report',
  countryRef: 'base.td',
  allowForeignVat: true,
  availabilityCondition: 'country',
  sequence: 10,
  columns: [
    // account_tax_report_td_balance, lines 11-15.
    {
      xmlid: 'account_tax_report_td_balance',
      sequence: 20,
      name: { en_US: 'Base', fr_FR: 'Base' },
      expressionLabel: 'base',
    },
    // account_tax_report_td_tax, lines 16-20.
    {
      xmlid: 'account_tax_report_td_tax',
      sequence: 30,
      name: { en_US: 'Tax', fr_FR: 'Taxe' },
      expressionLabel: 'tax',
    },
  ],
  lines: [
    {
      // account_tax_report_line_td_sales, lines 23-100.
      xmlid: 'account_tax_report_line_td_sales',
      code: 'TD_SALES',
      name: { en_US: 'Outgoing', fr_FR: 'Sortant' },
      hierarchyLevel: 0,
      parentXmlid: null,
      sequence: 40,
      expressions: [
        // lines 29-33.
        aggregation(
          'account_tax_report_line_td_sales_base_tag',
          'base',
          'TD_TAXABLE_18.base + TD_TAXABLE_9.base + TD_EXPORT.base + TD_SALE_EXEMPT.base',
        ),
        // lines 34-38.
        aggregation(
          'account_tax_report_line_td_sales_tax_tag',
          'tax',
          'TD_TAXABLE_18.tax + TD_TAXABLE_9.tax',
        ),
      ],
    },
    {
      // account_tax_report_line_sales_18, lines 41-57.
      xmlid: 'account_tax_report_line_sales_18',
      code: 'TD_TAXABLE_18',
      name: {
        en_US: 'Taxable operations at 18%',
        fr_FR: 'Opérations taxables à 18%',
      },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_sales',
      sequence: 50,
      expressions: [
        // lines 46-50.
        taxTags('account_tax_report_line_sales_18_base_tag', 'base', '-base_18'),
        // lines 51-55.
        taxTags('account_tax_report_line_sales_18_tax_tag', 'tax', '-tax_18'),
      ],
    },
    {
      // account_tax_report_line_sales_9, lines 58-74.
      xmlid: 'account_tax_report_line_sales_9',
      code: 'TD_TAXABLE_9',
      name: {
        en_US: 'Taxable operations at 9%',
        fr_FR: 'Opérations taxable à 9%',
      },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_sales',
      sequence: 60,
      expressions: [
        // lines 63-67.
        taxTags('account_tax_report_line_sales_9_base_tag', 'base', '-base_9'),
        // lines 68-72.
        taxTags('account_tax_report_line_sales_9_tax_tag', 'tax', '-tax_9'),
      ],
    },
    {
      // account_tax_report_line_sales_export, lines 75-86.
      xmlid: 'account_tax_report_line_sales_export',
      code: 'TD_EXPORT',
      name: { en_US: 'Export', fr_FR: 'Exportations' },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_sales',
      sequence: 70,
      expressions: [
        // lines 80-84.
        taxTags('account_tax_report_line_sales_export_base_tag', 'base', '-export'),
      ],
    },
    {
      // account_tax_report_line_sales_exempt, lines 87-98.
      xmlid: 'account_tax_report_line_sales_exempt',
      code: 'TD_SALE_EXEMPT',
      name: { en_US: 'Exempt', fr_FR: 'Exonéré' },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_sales',
      sequence: 80,
      expressions: [
        // lines 92-96.
        taxTags('account_tax_report_line_sales_exempt_base_tag', 'base', '-sale_exempt'),
      ],
    },
    {
      // account_tax_report_line_td_purchases, lines 101-166.
      xmlid: 'account_tax_report_line_td_purchases',
      code: 'TD_VAT_DEDUCT',
      name: { en_US: 'Incoming', fr_FR: 'Entrant' },
      hierarchyLevel: 0,
      parentXmlid: null,
      sequence: 90,
      expressions: [
        // lines 107-111.
        aggregation(
          'account_tax_report_line_td_purchases_base_tag',
          'base',
          'TD_PURC_TAXABLE.base + TD_IMPORT.base + TD_PURC_EXEMPT.base',
        ),
        // lines 112-116.
        aggregation('account_tax_report_line_td_purchase_tax_tag', 'tax', 'TD_PURC_TAXABLE.tax'),
      ],
    },
    {
      // account_tax_report_line_td_purchases_taxable, lines 119-135.
      xmlid: 'account_tax_report_line_td_purchases_taxable',
      code: 'TD_PURC_TAXABLE',
      name: { en_US: 'Taxable', fr_FR: 'Taxable' },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_purchases',
      sequence: 100,
      expressions: [
        // lines 124-128.
        taxTags('account_tax_report_line_td_purchases_taxable_base_tag', 'base', 'purc_base'),
        // lines 129-133.
        taxTags('account_tax_report_line_td_purchases_taxable_tax_tag', 'tax', 'purc_tax'),
      ],
    },
    {
      // account_tax_report_line_td_purchases_import, lines 136-152.
      xmlid: 'account_tax_report_line_td_purchases_import',
      code: 'TD_IMPORT',
      name: { en_US: 'Import', fr_FR: 'Importations' },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_purchases',
      sequence: 110,
      expressions: [
        // lines 141-145.
        taxTags('account_tax_report_line_td_purchases_import_base_tag', 'base', 'import_base'),
        // lines 146-150.
        taxTags('account_tax_report_line_td_purchases_import_tax_tag', 'tax', 'import_tax'),
      ],
    },
    {
      // account_tax_report_line_td_purchases_exempt, lines 153-165.
      xmlid: 'account_tax_report_line_td_purchases_exempt',
      code: 'TD_PURC_EXEMPT',
      name: { en_US: 'Exempt', fr_FR: 'Exonéré' },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_purchases',
      sequence: 120,
      expressions: [
        // lines 158-162.
        taxTags('account_tax_report_line_td_purchases_exempt_base_tag', 'base', 'purc_exempt'),
      ],
    },
    {
      // account_tax_report_line_td_net, lines 168-208.
      xmlid: 'account_tax_report_line_td_net',
      code: 'TD_NET',
      name: { en_US: 'Net VAT', fr_FR: 'TVA Nette' },
      hierarchyLevel: 0,
      parentXmlid: null,
      sequence: 130,
      expressions: [
        // lines 174-178.
        aggregation(
          'account_tax_report_line_td_net_tag',
          'tax',
          'TD_VAT_CREDIT.tax + TD_VAT_TO_PAY.tax',
        ),
      ],
    },
    {
      // account_tax_report_line_td_credit, lines 181-193.
      xmlid: 'account_tax_report_line_td_credit',
      code: 'TD_VAT_CREDIT',
      name: { en_US: 'VAT Credit', fr_FR: 'Crédit de TVA' },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_net',
      sequence: 140,
      expressions: [
        // lines 186-191.
        aggregation(
          'account_tax_report_line_td_credit_tax',
          'tax',
          'TD_VAT_DEDUCT.tax - TD_SALES.tax',
          'if_above(EUR(0))',
        ),
      ],
    },
    {
      // account_tax_report_line_td_to_pay, lines 194-207.
      xmlid: 'account_tax_report_line_td_to_pay',
      code: 'TD_VAT_TO_PAY',
      name: { en_US: 'VAT to pay', fr_FR: 'TVA à payer' },
      hierarchyLevel: 3,
      parentXmlid: 'account_tax_report_line_td_net',
      sequence: 150,
      expressions: [
        // lines 199-206.
        aggregation(
          'account_tax_report_line_td_to_pay_tax',
          'tax',
          'TD_SALES.tax - TD_VAT_DEDUCT.tax',
          'if_above(EUR(0))',
        ),
      ],
    },
  ],
};
