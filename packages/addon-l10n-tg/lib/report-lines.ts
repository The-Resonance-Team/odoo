import type { TgReportColumnSpec, TgReportLineSpec } from './report-spec';
import { bilingual as name } from './report-spec';
import { TG_REPORT_DEDUCTIBLE_LINES } from './report-lines-deductible';
import { TG_REPORT_SALES_LINES } from './report-lines-sales';

/**
 * The account.report structure of l10n_tg's VAT report.
 *
 * Source: odoo-old/addons/l10n_tg/data/account_tax_report_data.xml (323 lines):
 * one account.report, 2 account.report.column, 19 account.report.line and 29
 * account.report.expression records. Names are the XML name/name@fr pairs;
 * formulas are verbatim. Lines are in XML document order (depth first), which
 * the builder turns into Odoo's auto_sequence order and hierarchy.
 */

/** account.report.column records, XML order (account_tax_report_data.xml:11-21). */
export const TG_REPORT_COLUMNS: readonly TgReportColumnSpec[] = [
  {
    xmlid: 'account_tax_report_tg_balance',
    name: name('Base', 'Base'),
    expressionLabel: 'base',
    figureType: 'monetary',
  },
  {
    xmlid: 'account_tax_report_tg_tax',
    name: name('Tax', 'Taxe'),
    expressionLabel: 'tax',
    figureType: 'monetary',
  },
];

/** All account.report.line records in XML document order, with their expressions. */
export const TG_REPORT_LINES: readonly TgReportLineSpec[] = [
  ...TG_REPORT_SALES_LINES,
  ...TG_REPORT_DEDUCTIBLE_LINES,
];
