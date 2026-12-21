// IT-1 tax report structure of l10n_do as pure data.
//
// Source: odoo-old/addons/l10n_do/data/account_tax_report_data.xml (Odoo 20 @
// 67611077d3ee), generated into report-bundle.json by generate/report.ts.
// Structure, names, formulas and Odoo's XML-loader sequence are preserved;
// evaluation, rendering, PDF/XLSX export and the UI stay out (no report
// engine consumes this data yet).
import rawReport from './report-bundle.json';

export interface DoReportText {
  readonly en_US?: string;
  readonly es_419?: string;
}

export interface DoReportExpression {
  readonly xmlid: string;
  readonly label: string | null;
  readonly engine: string | null;
  readonly formula: string | null;
}

export interface DoReportLine {
  readonly xmlid: string;
  /** Odoo XML-loader auto_sequence value. */
  readonly sequence: number | null;
  readonly code: string | null;
  readonly name: DoReportText;
  /** Null when the XML does not set it (the ORM default applies). */
  readonly hierarchyLevel: number | null;
  readonly aggregationFormula: string | null;
  readonly expressions: readonly DoReportExpression[];
  readonly children: readonly DoReportLine[];
}

export interface DoReportColumn {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: DoReportText;
  readonly expressionLabel: string | null;
}

export interface DoTaxReport {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: DoReportText;
  readonly rootReportXmlid: string | null;
  readonly countryXmlid: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
}

export interface DoReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
}

interface ReportBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: DoReportCounts;
  readonly report: DoTaxReport;
  readonly columns: readonly DoReportColumn[];
  readonly lines: readonly DoReportLine[];
}

const bundle = rawReport as ReportBundle;

export const DO_REPORT_PROVENANCE = bundle.provenance;
export const DO_REPORT_COUNTS = bundle.counts;
export const DO_TAX_REPORT: DoTaxReport = bundle.report;
export const DO_TAX_REPORT_COLUMNS: readonly DoReportColumn[] = bundle.columns;
export const DO_TAX_REPORT_LINES: readonly DoReportLine[] = bundle.lines;

/** The report's lines depth-first, parents before children. */
export function flattenDoReportLines(
  lines: readonly DoReportLine[] = DO_TAX_REPORT_LINES,
): readonly DoReportLine[] {
  return lines.flatMap((line) => [line, ...flattenDoReportLines(line.children)]);
}

/** One line by its report code (e.g. 'IIB_TAXED'), or null. */
export function doReportLineByCode(code: string): DoReportLine | null {
  return flattenDoReportLines().find((line) => line.code === code) ?? null;
}

/** The tax tag names read by the tax_tags expressions, in document order. */
export function doReportTaxTagNames(): readonly string[] {
  return flattenDoReportLines().flatMap((line) =>
    line.expressions
      .filter((expression) => expression.engine === 'tax_tags' && expression.formula)
      .map((expression) => (expression.formula as string).replace(/^-/, '')),
  );
}

/** The line codes an aggregation formula sums ('A.balance + B.balance' -> A, B). */
export function doReportAggregationCodes(formula: string): readonly string[] {
  return formula
    .split('+')
    .map((term) => term.trim().split('.')[0] ?? '')
    .filter((code) => code !== '');
}

/** account.account.tag rows l10n_do adds (data/account_account_tag_data.xml). */
export interface DoAccountTag {
  readonly xmlid: string;
  readonly name: string;
  readonly applicability: string;
  readonly countryCode: string;
}

export const DO_ACCOUNT_TAGS: readonly DoAccountTag[] = Object.freeze([
  {
    xmlid: 'tag_tax_cost_purchase',
    name: 'tax.cost.purchase',
    applicability: 'taxes',
    countryCode: 'DO',
  },
  {
    xmlid: 'tag_tax_isr_purchase',
    name: 'tax.isr.purchase',
    applicability: 'taxes',
    countryCode: 'DO',
  },
]);
