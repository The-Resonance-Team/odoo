// Mauritania tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_mr/data/account_tax_report_data.xml (342 lines): one
// account.report (tax_report), 4 account.report.column, 23 account.report.line
// and 28 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:473, :628, :661-665), so the
// report is 10, columns 20-50 and lines 60-280 in depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:487-502)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded. `hierarchyLevel` reproduces
// _compute_hierarchy_level (:468-475), with the explicit XML 0 on top-level
// lines. `code` is null for the two lines the XML leaves without one
// (account.report.line.code is not required, :442).
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized; aggregation formulas are sums of line_code.expression_label
// terms; this file has no account_codes expression.
import type { MrTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type MrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MrReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface MrReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: MrReportReferences;
}

export interface MrReportLine {
  readonly xmlid: string;
  /** Null when the XML sets no code. */
  readonly code: string | null;
  readonly name: MrTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: MrReportFoldability;
  readonly expressions: readonly MrReportExpression[];
}

export interface MrReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MrTranslatedText;
  readonly expressionLabel: string | null;
}

export interface MrTaxReport {
  readonly xmlid: string;
  readonly name: MrTranslatedText;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly MrReportColumn[];
  readonly lines: readonly MrReportLine[];
}

export const MR_TAX_REPORT: MrTaxReport = rawReport as unknown as MrTaxReport;
