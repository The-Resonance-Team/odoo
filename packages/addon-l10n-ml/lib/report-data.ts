import type { MlReportLineSpec } from './report-types';
import { ML_VAT_REPORT_PAYABLE_LINES } from './report-lines-payable';
import { ML_VAT_REPORT_SALES_LINES } from './report-lines-sales';

/**
 * The `account.report` header of l10n_ml
 * `data/account_tax_report_data.xml` (record `account_tax_report_ml`).
 *
 * `root_report_id` points at the generic tax report and `country_id` at
 * Mali; `availability_condition` country makes the report available for
 * companies of that country, and `allow_foreign_vat` lets a foreign VAT
 * number be entered. Fields the XML does not set keep the model defaults.
 */
export const ML_VAT_REPORT_HEADER = {
  xmlid: 'account_tax_report_ml',
  name: { en_US: 'VAT Report', fr_FR: 'Déclaration TVA' },
  countryRef: 'base.ml',
  rootReportRef: 'account.generic_tax_report',
  allowForeignVat: true,
  availabilityCondition: 'country',
} as const;

/**
 * The two `account.report.column` records of the report: a Base column and a
 * Tax column. The XML sets no `figure_type`, so the model default
 * `monetary` applies.
 */
export const ML_VAT_REPORT_COLUMNS = [
  {
    xmlid: 'account_tax_report_ml_balance',
    name: { en_US: 'Base', fr_FR: 'Base' },
    expressionLabel: 'base',
  },
  {
    xmlid: 'account_tax_report_ml_tax',
    name: { en_US: 'Tax', fr_FR: 'Taxe' },
    expressionLabel: 'tax',
  },
] as const;

/**
 * The `account.report.line` tree of the report in XML document order, with
 * each line's `account.report.expression` records. Nested `children_ids`
 * become `children`; the builder derives parent, hierarchy level, sequence
 * and foldability from this tree. The tree is split by report side to keep
 * each source file small.
 */
export const ML_VAT_REPORT_LINES: readonly MlReportLineSpec[] = [
  ...ML_VAT_REPORT_SALES_LINES,
  ...ML_VAT_REPORT_PAYABLE_LINES,
];
