// Burkina Faso VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_bf/data/account_tax_report_data.xml: one account.report
// (account_tax_report_bf), 1 account.report.column, 40 account.report.line
// and 33 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this
// file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared by the records of a model having a
// sequence field; odoo/tools/convert.py:628, :662-666), so the report is 10,
// the column 20 and the lines 30-420 in depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded (no groupby is set). `hierarchyLevel`
// is the XML value or Odoo's Integer default 0.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation
// formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (ACCOUNT_CODES_ENGINE_TERM_REGEX,
// account_report.py:30-35; none in this file). Text and external formulas are
// literal strings, so they record no references.
import type { BfTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

/** Odoo's foldability value for a report line. */
export type BfReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a formula reads, resolved from the verbatim formula. */
export interface BfReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** One `account.report.expression` row. */
export interface BfReportExpression {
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
  readonly references: BfReportReferences;
}

/** One `account.report.line` row. */
export interface BfReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: BfTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: BfReportFoldability;
  readonly expressions: readonly BfReportExpression[];
}

/** One `account.report.column` row. */
export interface BfReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BfTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/** The VAT report header and its line tree. */
export interface BfTaxReport {
  readonly xmlid: string;
  readonly name: BfTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly BfReportColumn[];
  readonly lines: readonly BfReportLine[];
}

/** The VAT Report (Déclaration TVA) of l10n_bf. */
export const BF_TAX_REPORT: BfTaxReport = rawReport as unknown as BfTaxReport;
