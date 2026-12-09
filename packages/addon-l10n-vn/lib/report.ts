// Vietnam Form 01/GTGT tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_vn/data/account_tax_report_data.xml (693 lines): one
// account.report (form_01_gtgt_report), 4 account.report.column, 27
// account.report.line and 82 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:473, :662-666), so the report
// is 10, columns 20-50 and lines 60-320 in depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded. `hierarchyLevel` is the XML value.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation
// formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (ACCOUNT_CODES_ENGINE_TERM_REGEX,
// account_report.py:30-35; none in this file). Text and external formulas are
// literal strings, so they record no references.
import type { VnTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type VnReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface VnReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface VnReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: VnReportReferences;
}

export interface VnReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: VnTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: VnReportFoldability;
  readonly expressions: readonly VnReportExpression[];
}

export interface VnReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: VnTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface VnTaxReport {
  readonly xmlid: string;
  readonly name: VnTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly searchBar: boolean;
  readonly loadMoreLimit: number;
  readonly defaultOpeningDateFilter: string;
  readonly filterDateRange: boolean;
  readonly filterUnfoldAll: boolean;
  readonly filterGrowthComparison: boolean;
  readonly filterPeriodComparison: boolean;
  readonly filterJournals: boolean;
  readonly filterPartner: boolean;
  readonly filterShowDraft: boolean;
  readonly filterUnreconciled: boolean;
  readonly filterMultiCompany: string;
  readonly columns: readonly VnReportColumn[];
  readonly lines: readonly VnReportLine[];
}

export const VN_TAX_REPORT: VnTaxReport = rawReport as unknown as VnTaxReport;
