// Slovak VAT return (DPHv25) report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @67611077d3ee),
// addons/l10n_sk/data/tax_report.xml by generate/report.ts: one account.report
// (l10n_sk_vat_report), 2 account.report.column, 72 account.report.line and 75
// account.report.expression records, flattened in document order.
//
// The XML sets no sequence and the `<odoo>` element has no auto_sequence
// attribute, so Odoo's convert.py leaves every sequence at 0 and
// `_order = 'sequence, id'` falls back to document order: the arrays below are
// in that order. `hierarchyLevel` is the XML value when set, else
// _compute_hierarchy_level; `foldability` is _compute_foldability with no
// groupby on this report. See generate/report.ts for the exact source ranges.
import type { SkTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type SkReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface SkReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

export interface SkReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula text (trimmed), including sign. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: SkReportReferences;
}

export interface SkReportLine {
  readonly xmlid: string;
  /** Report line code, e.g. 'sk_01'; null for section lines (Odoo leaves it unset). */
  readonly code: string | null;
  readonly name: SkTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly foldability: SkReportFoldability;
  /** The XML `aggregation_formula` shortcut, empty in this file (`sk_total_17` etc.). */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly SkReportExpression[];
}

export interface SkReportColumn {
  readonly xmlid: string;
  readonly name: SkTranslatedText;
  readonly expressionLabel: string;
}

export interface SkTaxReport {
  readonly xmlid: string;
  readonly name: SkTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly availabilityCondition: string | null;
  readonly columns: readonly SkReportColumn[];
  readonly lines: readonly SkReportLine[];
}

export interface SkReportCounts {
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
}

const bundle = rawReport as unknown as {
  counts: SkReportCounts;
  report: SkTaxReport;
};

export const SK_REPORT_COUNTS: SkReportCounts = bundle.counts;
export const SK_TAX_REPORT: SkTaxReport = bundle.report;

/** Every line reachable from the report, flattened (the bundle already is). */
export function skReportLine(xmlid: string): SkReportLine | undefined {
  return SK_TAX_REPORT.lines.find((line) => line.xmlid === xmlid);
}

/** A line's ancestor chain, nearest parent first. */
export function skReportAncestors(line: SkReportLine): SkReportLine[] {
  const ancestors: SkReportLine[] = [];
  let parent = line.parentXmlid === null ? undefined : skReportLine(line.parentXmlid);
  while (parent) {
    ancestors.push(parent);
    parent = parent.parentXmlid === null ? undefined : skReportLine(parent.parentXmlid);
  }
  return ancestors;
}
