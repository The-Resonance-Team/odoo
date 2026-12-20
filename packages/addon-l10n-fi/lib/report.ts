// Finland VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_fi/data/account_tax_report_line.xml: one account.report
// (vat_report), 1 account.report.column, 23 account.report.line and 21 explicit
// account.report.expression records, plus 4 'balance' expressions created by
// the aggregation_formula shortcut. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence, so sequence reproduces Odoo's auto_sequence counter
// (odoo/tools/convert.py:472-475, :628, :661-666): report 10, column 20, lines
// 30-250 in depth-first document order (expressions have no sequence field in
// Odoo 20). hierarchyLevel and foldability reproduce the stored computes in
// addons/account/models/account_report.py:468-475 and :489-503.
//
// references records what each verbatim formula reads: tax_tags formulas name a
// tax tag after stripping leading '-' (account_account_tag.py:87-95),
// aggregation formulas are sums of line_code.expression_label terms
// (account_report.py:969-995), account_codes formulas name account code
// prefixes (none in this file).
import type { FiTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type FiReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface FiReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface FiReportExpression {
  /** Odoo xmlid; null for an expression created by a formula shortcut. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: FiReportReferences;
}

export interface FiReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: FiTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: FiReportFoldability;
  readonly expressions: readonly FiReportExpression[];
}

export interface FiReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: FiTranslatedText;
  readonly expressionLabel: string;
}

export interface FiTaxReport {
  readonly xmlid: string;
  readonly name: FiTranslatedText;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly FiReportColumn[];
  readonly lines: readonly FiReportLine[];
}

interface FiRawReportBundle {
  readonly report: FiTaxReport;
}

export const FI_TAX_REPORT: FiTaxReport = (rawReport as unknown as FiRawReportBundle).report;
