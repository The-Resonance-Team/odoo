// Serbian VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_rs/data/account_tax_report_data.xml (268 lines): one
// account.report (tax_report_vat), 1 account.report.column, 24
// account.report.line and 17 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// sequence reproduces Odoo's XML-loader auto_sequence counter
// (odoo/tools/convert.py:473, :662-666): report 10, column 20, lines 30-260 in
// depth-first document order. hierarchyLevel is the stored value after
// _compute_hierarchy_level (account_report.py:468-475): explicit XML values
// win (both titles are 0), children are parent + 3 when the parent is 0 and
// parent + 2 otherwise. foldability is _compute_foldability
// (account_report.py:490-502). Formulas are verbatim XML text.
import rawReport from './report-bundle.json';
import type { RsTranslatedText } from './bundle';

export type RsReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a verbatim formula reads, following the model code that evaluates it. */
export interface RsReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in RS). */
  readonly accountCodes: readonly string[];
}

export interface RsReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range; the RS XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: RsReportReferences;
}

export interface RsReportLine {
  readonly xmlid: string;
  /** Report line code (c001, ...); titles have none. */
  readonly code: string | null;
  readonly name: RsTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: RsReportFoldability;
  readonly expressions: readonly RsReportExpression[];
}

export interface RsReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: RsTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default 'monetary': the XML does not set figure_type. */
  readonly figureType: string;
}

export interface RsTaxReport {
  readonly xmlid: string;
  readonly name: RsTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly RsReportColumn[];
  readonly lines: readonly RsReportLine[];
}

export const RS_TAX_REPORT: RsTaxReport = rawReport as unknown as RsTaxReport;

/**
 * Tag name a tax_tags formula reads: _get_tax_tags_domain lstrips '-'
 * (account_account_tag.py:87-95). No trimming: Odoo does not trim either.
 */
export function rsTaxTagName(formula: string): string {
  return formula.replace(/^-+/, '');
}

/**
 * Line codes an aggregation formula reads: _get_aggregation_terms_details
 * (account_report.py:969-995) removes whitespace and parentheses, splits on
 * [-+/*], skips numeric terms and keeps the code before each '.'.
 */
export function rsAggregationLineCodes(formula: string): readonly string[] {
  const out: string[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const code = term.split('.')[0] ?? '';
    if (code && !out.includes(code)) out.push(code);
  }
  return out;
}

export function rsReportLineByCode(
  code: string,
  report: RsTaxReport = RS_TAX_REPORT,
): RsReportLine | null {
  return report.lines.find((line) => line.code === code) ?? null;
}

export function rsReportLineByXmlid(
  xmlid: string,
  report: RsTaxReport = RS_TAX_REPORT,
): RsReportLine | null {
  return report.lines.find((line) => line.xmlid === xmlid) ?? null;
}

/** Every expression of the report in document order. */
export function rsReportExpressions(
  report: RsTaxReport = RS_TAX_REPORT,
): readonly RsReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}

/** Distinct tax tag names the report reads, in first-appearance order. */
export function rsReportTaxTagNames(report: RsTaxReport = RS_TAX_REPORT): readonly string[] {
  return [
    ...new Set(
      rsReportExpressions(report).flatMap((expression) =>
        expression.engine === 'tax_tags' ? [rsTaxTagName(expression.formula)] : [],
      ),
    ),
  ];
}

/** Distinct report line codes the aggregation expressions read. */
export function rsReportAggregationLineCodes(
  report: RsTaxReport = RS_TAX_REPORT,
): readonly string[] {
  return [
    ...new Set(
      rsReportExpressions(report).flatMap((expression) =>
        expression.engine === 'aggregation' ? rsAggregationLineCodes(expression.formula) : [],
      ),
    ),
  ];
}
