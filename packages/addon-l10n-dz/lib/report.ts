// Algeria tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_dz/data/tax_report.xml (874 lines): one account.report
// (tax_report), 4 account.report.column, 39 account.report.line and 98
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// <odoo> has no auto_sequence, so Odoo's loader assigns no sequence
// (odoo/tools/convert.py:628, :661-665): every sequence stays at the ORM
// default 0 and nothing is recorded here.
//
// hierarchyLevel is _compute_hierarchy_level (account_report.py:468-476) with
// the four values the XML writes explicitly taken verbatim (the root 0 and
// three sections 1). foldability is _compute_foldability
// (account_report.py:490-502) for this report (no groupby): a line with
// children is always_unfolded, else an aggregation/external expression makes
// it never_unfolded, else always_unfolded.
//
// references records what each verbatim formula reads: tax_tags names the tag
// after lstrip('-') (account_account_tag.py:87-95); aggregation terms are
// split on operators after whitespace and parentheses are removed
// (account_report.py:972-995) and each non-numeric term contributes its line
// code, first appearance kept; external formulas are literal strings
// ('sum'). No account_codes expression exists in this report.
import type { DzTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type DzReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface DzReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula; none in this report. */
  readonly accountCodes: readonly string[];
}

export interface DzReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign, spacing and newlines. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope (never here). */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: DzReportReferences;
}

export interface DzReportLine {
  readonly xmlid: string;
  /** Null for the four lines the XML leaves without a code (root and three sections). */
  readonly code: string | null;
  readonly name: DzTranslatedText;
  readonly parentXmlid: string | null;
  readonly hierarchyLevel: number;
  readonly foldability: DzReportFoldability;
  readonly expressions: readonly DzReportExpression[];
}

export interface DzReportColumn {
  readonly xmlid: string;
  readonly name: DzTranslatedText;
  readonly expressionLabel: string;
}

export interface DzTaxReport {
  readonly xmlid: string;
  readonly name: DzTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly DzReportColumn[];
  /** Depth-first document order, like the XML. */
  readonly lines: readonly DzReportLine[];
}

export const DZ_TAX_REPORT: DzTaxReport = rawReport as unknown as DzTaxReport;
