// Ireland tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ie/data/tax_report-ie.xml: one account.report (Tax Report),
// 1 account.report.column, 9 account.report.line and 11
// account.report.expression records (8 tax_tags, 3 aggregation). Data lives
// in report-bundle.json (generated deployment data, not linted source); this
// file is its typed surface.
//
// The XML root sets no auto_sequence, so `sequence` is null everywhere and
// the Odoo model default (0) applies. `hierarchyLevel` reproduces
// account.report.line._compute_hierarchy_level (account_report.py:468-475)
// and `foldability` reproduces _compute_foldability
// (account_report.py:490-502) for this report. Formulas are
// whitespace-normalized but otherwise verbatim, signs included.
import type { IeTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

/** account.report.line.foldability for this report's data. */
export type IeReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a report expression's formula reads. */
export interface IeReportReferences {
  /** Tax tag names read by a tax_tags formula (sign stripped). */
  readonly taxTags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

/** One account.report.expression row. */
export interface IeReportExpression {
  readonly xmlid: string;
  /** Owning line; every expression of this report is nested under a line. */
  readonly lineXmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Whitespace-normalized XML formula, sign included. */
  readonly formula: string;
  /** The if_above(...) guard, when the XML sets one. */
  readonly subformula: string | null;
  /** Null when the XML sets no sequence (no auto_sequence root). */
  readonly sequence: number | null;
  readonly references: IeReportReferences;
}

/** One account.report.line row with its nested expressions. */
export interface IeReportLine {
  readonly xmlid: string;
  /** Null for the T3/T4 aggregation-only lines, which the XML does not code. */
  readonly code: string | null;
  readonly name: IeTranslatedText;
  readonly hierarchyLevel: number;
  readonly sequence: number | null;
  readonly parentXmlid: string | null;
  readonly foldability: IeReportFoldability;
  readonly childXmlids: readonly string[];
  readonly expressions: readonly IeReportExpression[];
}

/** One account.report.column row. */
export interface IeReportColumn {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: IeTranslatedText;
  readonly expressionLabel: string;
}

/** The account.report header row. */
export interface IeReportHeader {
  readonly xmlid: string;
  readonly name: IeTranslatedText;
  readonly rootReportXmlid: string | null;
  readonly countryXmlid: string | null;
  readonly allowForeignVat: boolean | null;
  readonly availabilityCondition: string | null;
  readonly sequence: number | null;
}

/** Record totals the generator asserts against the pinned XML. */
export interface IeReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
}

/** The whole IE tax report structure. */
export interface IeTaxReport {
  readonly provenance: Record<string, unknown>;
  readonly counts: IeReportCounts;
  readonly report: IeReportHeader;
  readonly columns: readonly IeReportColumn[];
  readonly lines: readonly IeReportLine[];
  readonly expressions: readonly IeReportExpression[];
}

export const IE_TAX_REPORT: IeTaxReport = rawReport as unknown as IeTaxReport;

/** A line by its report code (only the coded lines are findable). */
export function ieReportLineByCode(
  code: string,
  report: IeTaxReport = IE_TAX_REPORT,
): IeReportLine | undefined {
  return report.lines.find((line) => line.code === code);
}

/** An expression by its xmlid. */
export function ieReportExpression(
  xmlid: string,
  report: IeTaxReport = IE_TAX_REPORT,
): IeReportExpression | undefined {
  return report.expressions.find((expression) => expression.xmlid === xmlid);
}

/** Every tax tag name the report formulas read, first-seen order. */
export function ieReportTaxTagNames(report: IeTaxReport = IE_TAX_REPORT): readonly string[] {
  const names: string[] = [];
  for (const expression of report.expressions) {
    for (const name of expression.references.taxTags) {
      if (!names.includes(name)) names.push(name);
    }
  }
  return names;
}

/** Every report line code the aggregation formulas read, first-seen order. */
export function ieReportAggregationLineCodes(
  report: IeTaxReport = IE_TAX_REPORT,
): readonly string[] {
  const codes: string[] = [];
  for (const expression of report.expressions) {
    for (const code of expression.references.lineCodes) {
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}
