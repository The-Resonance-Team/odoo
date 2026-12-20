// Pure port of the l10n_ch tax report structure.
// Source: odoo-old/addons/l10n_ch/data/account_tax_report_data.xml (605 lines).
// Plain data only: no ORM, recordsets or database. The XML loader is out of
// scope; this records the hierarchy, codes, aggregation formulas and tax-tag
// expressions. Display names and translations are not ported.

import { OTHER_MOVEMENT_LINES, TURNOVER_LINES, type ChTaxReportLineData } from './tax-report-lines';
import { TAX_CALCULATION_LINES } from './tax-report-lines-calc';

export type { ChReportExpression } from './tax-report-expression';

/** One account.report.column of the Swiss report. */
export interface ChReportColumn {
  readonly name: string;
  readonly expressionLabel: string;
}

/** One account.report.line, flattened with its parent instead of children_ids. */
export type ChTaxReportLine = ChTaxReportLineData;

/** The account.report header and its lines. */
export interface ChTaxReport {
  readonly xmlid: 'tax_report';
  readonly name: 'Tax Report';
  readonly rootReport: 'account.generic_tax_report';
  readonly country: 'base.ch';
  readonly allowForeignVat: true;
  readonly availabilityCondition: 'country';
  readonly columns: readonly ChReportColumn[];
  readonly lines: readonly ChTaxReportLine[];
}

/** The Swiss VAT report as declared by account_tax_report_data.xml. */
export const CH_TAX_REPORT: ChTaxReport = {
  xmlid: 'tax_report',
  name: 'Tax Report',
  rootReport: 'account.generic_tax_report',
  country: 'base.ch',
  allowForeignVat: true,
  availabilityCondition: 'country',
  columns: [{ name: 'Balance', expressionLabel: 'balance' }],
  // Document order: turnover, tax calculation, other movements.
  lines: [...TURNOVER_LINES, ...TAX_CALCULATION_LINES, ...OTHER_MOVEMENT_LINES],
};

/** Find a report line by its Odoo code (e.g. 'tax_ch_303a'). */
export function swissTaxReportLine(code: string): ChTaxReportLine | undefined {
  return CH_TAX_REPORT.lines.find((line) => line.code === code);
}
