import type { MlReportLineSpec } from './report-types';

/**
 * The outgoing side of the Mali VAT report: the `ML_SALES` line and its
 * nested `children_ids` from `l10n_ml/data/account_tax_report_data.xml`.
 * See `report-data.ts` for the shared conventions.
 */
export const ML_VAT_REPORT_SALES_LINES: readonly MlReportLineSpec[] = [
  {
    xmlid: 'account_tax_report_line_ml_sales',
    code: 'ML_SALES',
    name: { en_US: 'Outgoing', fr_FR: 'Sortant' },
    expressions: [
      [
        'account_tax_report_line_ml_sales_base',
        'base',
        'aggregation',
        'ML_TAXABLE_18.base + ML_TAXABLE_5.base + ML_TAXABLE_SD.base + ML_EXPORT.base + ML_SALE_EXEMPT.base',
      ],
      [
        'account_tax_report_line_ml_sales_tax',
        'tax',
        'aggregation',
        'ML_TAXABLE_18.tax + ML_TAXABLE_5.tax + ML_TAXABLE_SD.tax',
      ],
    ],
    children: [
      {
        xmlid: 'account_tax_report_line_ml_sales_18',
        code: 'ML_TAXABLE_18',
        name: { en_US: 'Taxable operations at 18%', fr_FR: 'Opération taxable à 18%' },
        expressions: [
          [
            'account_tax_report_line_ml_sales_18_base',
            'base',
            'aggregation',
            'ML_TAXABLE_18.sale + ML_TAXABLE_18.purchase',
          ],
          ['account_tax_report_line_ml_sales_18_base_sale', 'sale', 'tax_tags', '-base_18'],
          [
            'account_tax_report_line_ml_sales_18_base_purchase',
            'purchase',
            'tax_tags',
            'base_18_rc',
          ],
          ['account_tax_report_line_ml_sales_18_tax', 'tax', 'tax_tags', '-tax_18'],
        ],
      },
      {
        xmlid: 'account_tax_report_line_ml_sales_5',
        code: 'ML_TAXABLE_5',
        name: { en_US: 'Taxable operations at 5%', fr_FR: 'Opération taxable à 5%' },
        expressions: [
          [
            'account_tax_report_line_ml_sales_5_base',
            'base',
            'aggregation',
            'ML_TAXABLE_5.sale + ML_TAXABLE_5.purchase',
          ],
          ['account_tax_report_line_ml_sales_5_base_sale', 'sale', 'tax_tags', '-base_5'],
          ['account_tax_report_line_ml_sales_5_base_purchase', 'purchase', 'tax_tags', 'base_5_rc'],
          ['account_tax_report_line_ml_sales_5_tax', 'tax', 'tax_tags', '-tax_5'],
        ],
      },
      {
        xmlid: 'account_tax_report_line_ml_sales_sd',
        code: 'ML_TAXABLE_SD',
        name: { en_US: 'Self Delivery', fr_FR: 'Livraison à soi-même' },
        expressions: [
          [
            'account_tax_report_line_ml_sales_sd_base',
            'base',
            'aggregation',
            'ML_TAXABLE_SD_18.base + ML_TAXABLE_SD_5.base',
          ],
          [
            'account_tax_report_line_ml_sales_sd_tax',
            'tax',
            'aggregation',
            'ML_TAXABLE_SD_18.tax + ML_TAXABLE_SD_5.tax',
          ],
        ],
        children: [
          {
            xmlid: 'account_tax_report_line_ml_sales_sd_18',
            code: 'ML_TAXABLE_SD_18',
            name: { en_US: 'at 18%', fr_FR: 'à 18%' },
            expressions: [
              ['account_tax_report_line_ml_sales_sd_18_base', 'base', 'tax_tags', 'base_lasm_18'],
              ['account_tax_report_line_ml_sales_sd_18_tax', 'tax', 'tax_tags', '-tax_lasm_18'],
            ],
          },
          {
            xmlid: 'account_tax_report_line_ml_sales_sd_5',
            code: 'ML_TAXABLE_SD_5',
            name: { en_US: 'at 5%', fr_FR: 'à 5%' },
            expressions: [
              ['account_tax_report_line_ml_sales_sd_5_base', 'base', 'tax_tags', 'base_lasm_5'],
              ['account_tax_report_line_ml_sales_sd_5_tax', 'tax', 'tax_tags', '-tax_lasm_5'],
            ],
          },
        ],
      },
      {
        xmlid: 'account_tax_report_line_ml_sales_export',
        code: 'ML_EXPORT',
        name: { en_US: 'Export', fr_FR: 'Exportations' },
        expressions: [
          ['account_tax_report_line_ml_sales_export_base', 'base', 'tax_tags', '-export'],
        ],
      },
      {
        xmlid: 'account_tax_report_line_ml_sales_exempt',
        code: 'ML_SALE_EXEMPT',
        name: { en_US: 'Exempt', fr_FR: 'Exonéré' },
        expressions: [
          ['account_tax_report_line_ml_sales_exempt_base', 'base', 'tax_tags', '-sale_exempt'],
        ],
      },
    ],
  },
];
