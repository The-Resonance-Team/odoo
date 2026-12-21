// Sweden Skatterapport structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_se/data/account_tax_report_data.xml: one account.report,
// 1 account.report.column and 38 account.report.line records with 28 explicit
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets auto_sequence="1": `sequence` reproduces Odoo's XML loader
// counter (10 for the report, 20 for the column, 30.. for lines in document
// order; odoo/tools/convert.py:473, :662-666). `foldability` reproduces
// _compute_foldability (account_report.py:490-502): children =>
// always_unfolded, else an aggregation/external expression => never_unfolded,
// else always_unfolded.
//
// `aggregationFormula` is the line shortcut field (account_report.py:458).
// Its inverse creates a 'balance' aggregation expression when the line loads
// (account_report.py:581-615), so those expressions have no XML id and are
// represented by the line field plus `aggregationLineCodes`, the line codes
// the formula reads. `references.tags` on an expression names the tax tags its
// tax_tags formula reads, with the leading sign and whitespace normalized.
import type { SeTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type SeReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface SeReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
}

export interface SeReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: SeReportReferences;
}

export interface SeReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: SeTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: SeReportFoldability;
  /** The line's aggregation_formula shortcut, null when unset. */
  readonly aggregationFormula: string | null;
  /** Line codes read by aggregationFormula (its implicit expression). */
  readonly aggregationLineCodes: readonly string[];
  readonly expressions: readonly SeReportExpression[];
}

export interface SeReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: SeTranslatedText;
  readonly expressionLabel: string;
}

export interface SeTaxReport {
  readonly xmlid: string;
  readonly name: SeTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly SeReportColumn[];
  readonly lines: readonly SeReportLine[];
}

export const SE_TAX_REPORT: SeTaxReport = rawReport as unknown as SeTaxReport;
