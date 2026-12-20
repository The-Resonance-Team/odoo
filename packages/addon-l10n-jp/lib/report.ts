// Japan JCT tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/report.ts: 11 files under addons/l10n_jp/data/ declare 12
// account.report, 29 account.report.column, 372 account.report.line and
// 1069 account.report.expression records (120 tax_tags, 889 aggregation,
// 60 external). Data lives in report-bundle.json (generated deployment data,
// not linted source); this file is its typed surface.
//
// Records are flattened in document order with the parent relation kept.
// `sequence` is null when the XML sets none (these files have no
// auto_sequence root attribute, so Odoo's Integer default applies).
// `foldability` reproduces _compute_foldability (account_report.py:490-502):
// children => always_unfolded, else aggregation/external => never_unfolded,
// else always_unfolded (no line here has groupby fields).
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag after lstrip('-')
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are the line_code.expression_label terms of _get_aggregation_terms_details
// (account_report.py:969-995), including its if_other_expr_above/below
// subformula match. External formulas are literal values and read nothing.
import type { JpTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type JpReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** One line_code.expression_label term read by an aggregation formula. */
export interface JpAggregationTerm {
  readonly lineCode: string;
  /** Expression labels read on that line, sorted; Odoo keeps them as a set. */
  readonly expressionLabels: readonly string[];
}

export interface JpReportReferences {
  /** Tax tag names read by a tax_tags formula, minus a leading '-'. */
  readonly tags: readonly string[];
  /** Line terms read by an aggregation formula or its if_other_expr subformula. */
  readonly aggregationTerms: readonly JpAggregationTerm[];
}

export interface JpReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in these files. */
  readonly engine: string;
  /** Verbatim XML formula text (Odoo does not strip char fields). */
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: JpReportReferences;
}

export interface JpReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: JpTranslatedText;
  readonly hierarchyLevel: number | null;
  readonly parentXmlid: string | null;
  readonly sequence: number | null;
  readonly foldability: JpReportFoldability;
  readonly expressions: readonly JpReportExpression[];
}

export interface JpReportColumn {
  readonly xmlid: string;
  readonly name: JpTranslatedText;
  readonly expressionLabel: string | null;
  readonly sequence: number | null;
}

export interface JpReport {
  readonly xmlid: string;
  readonly name: JpTranslatedText;
  readonly sequence: number | null;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly availabilityCondition: string | null;
  readonly activeFallback: boolean | null;
  readonly useSections: boolean | null;
  /** account.report xmlids in the section_report_ids eval, module-qualified. */
  readonly sectionReportXmlids: readonly string[];
  readonly columns: readonly JpReportColumn[];
  readonly lines: readonly JpReportLine[];
}

export interface JpReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
}

interface JpRawReportBundle {
  readonly counts: JpReportCounts;
  readonly reports: readonly JpReport[];
}

const bundle = rawReport as unknown as JpRawReportBundle;

export const JP_TAX_REPORTS: readonly JpReport[] = bundle.reports;
export const JP_REPORT_COUNTS: JpReportCounts = bundle.counts;
