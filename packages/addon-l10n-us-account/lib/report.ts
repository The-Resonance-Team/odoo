// United States tax report structure of l10n_us_account (tax_report.xml).
//
// Provenance: odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_us_account/data/tax_report.xml (21 lines): one account.report,
// two account.report.column records, no lines and no expressions.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter, shared across records in document order (report 10,
// columns 20 and 30). `figureType` is the XML value (monetary on both
// columns). There is no report line, so the report has no expression.

export interface UsReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface UsTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly rootReportRef: string;
  readonly countryRef: string;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly UsReportColumn[];
  readonly lines: readonly never[];
  readonly expressions: readonly never[];
}

/** The tax_report.xml records, transcribed (tax_report.xml:3-20). */
export const US_TAX_REPORT: UsTaxReport = {
  xmlid: 'l10n_us_account.tax_report',
  name: 'Tax Report',
  rootReportRef: 'account.generic_tax_report',
  countryRef: 'base.us',
  availabilityCondition: 'country',
  sequence: 10,
  columns: [
    {
      xmlid: 'l10n_us_account.column_net',
      sequence: 20,
      name: 'Total Sales',
      expressionLabel: 'net',
      figureType: 'monetary',
    },
    {
      xmlid: 'l10n_us_account.column_tax',
      sequence: 30,
      name: 'Tax',
      expressionLabel: 'tax',
      figureType: 'monetary',
    },
  ],
  lines: [],
  expressions: [],
};
