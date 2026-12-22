import type { TgReportLineSpec } from './report-spec';
import { bilingual as name, expression as expr } from './report-spec';

/**
 * Outgoing side of l10n_tg's VAT report, in XML document order.
 *
 * Source: odoo-old/addons/l10n_tg/data/account_tax_report_data.xml:23-174.
 * Names are the XML name/name@fr pairs and formulas are verbatim.
 */
export const TG_REPORT_SALES_LINES: readonly TgReportLineSpec[] = [
  {
    xmlid: 'account_tax_report_line_tg_sales',
    code: 'TG_SALES',
    name: name('1/11. Outgoing', '1/11. Sortant'),
    hierarchyLevel: 0,
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_base_tag',
        'base',
        'aggregation',
        'TG_NON_TAXABLE.base + TG_TAXABLE.base',
      ),
      expr('account_tax_report_line_tg_sales_tax_tag', 'tax', 'aggregation', 'TG_TAXABLE.tax'),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_non_taxable',
    code: 'TG_NON_TAXABLE',
    name: name('2. Non Taxable operations', '2. Opérations non taxables'),
    parentXmlid: 'account_tax_report_line_tg_sales',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_non_taxable_base_tag',
        'base',
        'aggregation',
        'TG_SALE_EXEMPT.base + TG_SALE_NOT_IMPOSABLE.base + TG_EXPORT.base',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_non_taxable_exempt',
    code: 'TG_SALE_EXEMPT',
    name: name('3. Exempt', '3. Exonérées'),
    parentXmlid: 'account_tax_report_line_tg_sales_non_taxable',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_non_taxable_exempt_base_tag',
        'base',
        'tax_tags',
        '-TG_3',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_non_taxable_not_imposable',
    code: 'TG_SALE_NOT_IMPOSABLE',
    name: name('4. Not imposable', '4. Non imposées'),
    parentXmlid: 'account_tax_report_line_tg_sales_non_taxable',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_non_taxable_not_imposable_base_tag',
        'base',
        'tax_tags',
        '-TG_4',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_non_taxable_sales_export',
    code: 'TG_EXPORT',
    name: name('5. Export Non imposable', '5. Exportations de produits non taxables'),
    parentXmlid: 'account_tax_report_line_tg_sales_non_taxable',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_non_taxable_export_base_tag',
        'base',
        'tax_tags',
        '-TG_5',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_taxable',
    code: 'TG_TAXABLE',
    name: name('6/12. Taxable operations', '6/12. Opérations taxables'),
    parentXmlid: 'account_tax_report_line_tg_sales',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_taxable_base_tag',
        'base',
        'aggregation',
        'TG_TAXABLE_18.base + TG_TAXABLE_PM.base + TG_TAXABLE_SD.base + TG_TAXABLE_EXPORT.base',
      ),
      expr(
        'account_tax_report_line_tg_sales_taxable_tax_tag',
        'tax',
        'aggregation',
        'TG_TAXABLE_18.tax + TG_TAXABLE_PM.tax + TG_TAXABLE_SD.tax',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_taxable_18',
    code: 'TG_TAXABLE_18',
    name: name('7/13. At 18%', '7/13. A 18%'),
    parentXmlid: 'account_tax_report_line_tg_sales_taxable',
    expressions: [
      expr('account_tax_report_line_tg_sales_taxable_18_base_tag', 'base', 'tax_tags', '-TG_7'),
      expr('account_tax_report_line_tg_sales_taxable_18_tax_tag', 'tax', 'tax_tags', '-TG_13'),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_taxable_public_market',
    code: 'TG_TAXABLE_PM',
    name: name('8/14. Public Markets', '8/14. Marchés publics avec Chèque Trésor'),
    parentXmlid: 'account_tax_report_line_tg_sales_taxable',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_taxable_public_market_base_tag',
        'base',
        'tax_tags',
        '-TG_8',
      ),
      expr(
        'account_tax_report_line_tg_sales_taxable_public_market_tax_tag',
        'tax',
        'tax_tags',
        '-TG_14',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_taxable_self_delivery',
    code: 'TG_TAXABLE_SD',
    name: name('9/15. Self Delivery', '9/15. Livraison à soi-meme (L.A.S.M.)'),
    parentXmlid: 'account_tax_report_line_tg_sales_taxable',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_taxable_self_delivery_base_tag',
        'base',
        'tax_tags',
        '-TG_9',
      ),
      expr(
        'account_tax_report_line_tg_sales_taxable_self_delivery_tax_tag',
        'tax',
        'tax_tags',
        '-TG_15',
      ),
    ],
  },
  {
    xmlid: 'account_tax_report_line_tg_sales_taxable_export',
    code: 'TG_TAXABLE_EXPORT',
    name: name('10. Exports', '10. Exportations'),
    parentXmlid: 'account_tax_report_line_tg_sales_taxable',
    expressions: [
      expr(
        'account_tax_report_line_tg_sales_taxable_taxable_export_base_tag',
        'base',
        'tax_tags',
        '-TG_10',
      ),
    ],
  },
];
