// Zambia VAT Return tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_zm_account/data/account_tax_report_data.xml (94 record
// elements): one account.report (zm_tax_report), 2 account.report.column,
// 42 account.report.line and 49 account.report.expression records. Data lives
// in report-bundle.json (generated deployment data, not linted source); this
// file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:472-475, :628, :661-666), so
// the report is 10, columns 20-30 and lines 40-450 in depth-first document
// order. `foldability` reproduces _compute_foldability (account_report.py)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded (no groupby, so never 'foldable').
// `hierarchyLevel` is the XML value for titles (0) and the computed value for
// their children (3).
//
// `references` records what each formula reads, following the model code:
// tax_tags formulas name a tax tag, optional leading '-' normalized
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms (_get_aggregation_terms_details,
// account_report.py:972-995); this report has no account_codes formula.
// Text and external formulas are literal strings, so they record no
// references.
import type { ZmTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type ZmReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface ZmReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface ZmReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign, spacing and parentheses. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly figureType: string | null;
  /** Odoo default strict_range: the XML sets no date_scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ZmReportReferences;
}

export interface ZmReportLine {
  readonly xmlid: string;
  /** Null for the four title lines, which only group children. */
  readonly code: string | null;
  readonly name: ZmTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: ZmReportFoldability;
  readonly expressions: readonly ZmReportExpression[];
}

export interface ZmReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: ZmTranslatedText;
  readonly expressionLabel: string;
  /** Null: the XML does not set it; Odoo's default is 'monetary'. */
  readonly figureType: string | null;
}

export interface ZmTaxReport {
  readonly xmlid: string;
  readonly name: ZmTranslatedText;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly ZmReportColumn[];
  readonly lines: readonly ZmReportLine[];
}

export interface ZmReportCounts {
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
}

const bundle = rawReport as {
  provenance: Record<string, unknown>;
  counts: ZmReportCounts;
  report: ZmTaxReport;
};

export const ZM_REPORT_PROVENANCE = bundle.provenance;
export const ZM_REPORT_COUNTS = bundle.counts;
export const ZM_TAX_REPORT: ZmTaxReport = bundle.report;
