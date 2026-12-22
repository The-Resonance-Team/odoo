// Central African Republic VAT Report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_cf/data/account_tax_report_data.xml (228 lines): one
// account.report (account_tax_report_cf), 2 account.report.column, 13
// account.report.line and 20 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (odoo/tools/convert.py:628, :661-665). The counter is
// shared by every record nested in one top-level <record> and advances only for
// models that have a sequence field (account.report, account.report.column and
// account.report.line; account.report.expression has none), so the report is 10,
// the columns 20-30 and the lines 40-160 in depth-first document order.
// `hierarchyLevel` reproduces _compute_hierarchy_level
// (account_report.py:468-475): an explicit XML value wins (readonly=False), and a
// child of a level-0 line adds 3 while a deeper child adds 2. `foldability`
// reproduces _compute_foldability (account_report.py:490-502): a line with
// children is always_unfolded, else an aggregation/external expression makes it
// never_unfolded, else always_unfolded (the report sets no groupby).
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name `formula.lstrip('-')`
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas are
// split on operators after removing spaces and parentheses, numeric terms are
// skipped and each `code.total` term names its line code
// (_get_aggregation_terms_details, account_report.py:969-986); account_codes
// formulas name account code prefixes (none in this report).
import type { CfTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

/** Odoo's foldability value for a report line. */
export type CfReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a formula reads, resolved from the verbatim formula. */
export interface CfReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** One account.report.expression row. */
export interface CfReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim XML text of the formula, including its whitespace. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: CfReportReferences;
}

/** One account.report.line row. */
export interface CfReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: CfTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: CfReportFoldability;
  readonly expressions: readonly CfReportExpression[];
}

/** One account.report.column row. */
export interface CfReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CfTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/** The Central African Republic VAT return: header plus the flat line tree (parent before children). */
export interface CfTaxReport {
  readonly xmlid: string;
  readonly name: CfTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly CfReportColumn[];
  readonly lines: readonly CfReportLine[];
}

/** Source addon file and pinned commit the report data came from. */
export interface CfReportProvenance {
  readonly addon: string;
  readonly odooCommit: string;
  readonly source: string;
}

interface CfRawReportBundle {
  readonly provenance: CfReportProvenance;
  readonly report: CfTaxReport;
}

const bundle = rawReport as unknown as CfRawReportBundle;

/** Source addon file and pinned commit the report data came from. */
export const CF_REPORT_PROVENANCE: CfReportProvenance = bundle.provenance;

/** The single Central African Republic VAT return. */
export const CF_TAX_REPORT: CfTaxReport = bundle.report;

/** Every expression of a report in document order. */
export function cfReportExpressions(
  report: CfTaxReport = CF_TAX_REPORT,
): readonly CfReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}

/** Every distinct tax tag name a report's tax_tags formulas read, in first-use order. */
export function cfReportTagNames(report: CfTaxReport = CF_TAX_REPORT): readonly string[] {
  const names: string[] = [];
  for (const expression of cfReportExpressions(report)) {
    for (const tag of expression.references.tags) {
      if (!names.includes(tag)) names.push(tag);
    }
  }
  return names;
}

/** Every distinct line code a report's aggregation formulas read, in first-use order. */
export function cfReportAggregationTargets(report: CfTaxReport = CF_TAX_REPORT): readonly string[] {
  const codes: string[] = [];
  for (const expression of cfReportExpressions(report)) {
    for (const code of expression.references.lineCodes) {
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}

/**
 * Aggregation targets that no line of the report defines. Odoo resolves them by
 * line code inside the report; an empty list means every formula target exists.
 */
export function cfReportUnresolvedLineCodes(
  report: CfTaxReport = CF_TAX_REPORT,
): readonly string[] {
  const defined = new Set(report.lines.map((line) => line.code));
  return cfReportAggregationTargets(report).filter((code) => !defined.has(code));
}
