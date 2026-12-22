// Singapore GST tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old addons/l10n_sg/data/account_tax_report_data.xml
// by generate/report.ts: one account.report (tax_report), 1 account.report.column,
// 28 account.report.line, 19 XML account.report.expression records plus 4
// 'balance' aggregation expressions materialized by the line-level
// aggregation_formula shortcut. Data lives in report-bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (odoo/tools/convert.py:472-475, :628, :661-665), so the
// report is 10, the column 20 and the lines 30-300 in depth-first document
// order. `foldability` reproduces _compute_foldability
// (addons/account/models/account_report.py:490-502) for this report: children
// => always_unfolded, else aggregation/external => never_unfolded, else
// always_unfolded. `hierarchyLevel` is the XML value.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation
// formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (ACCOUNT_CODES_ENGINE_TERM_REGEX,
// account_report.py:30-35; none in this file). Text and external formulas are
// literal strings, so they record no references.
import type { SgTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type SgReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface SgReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface SgReportExpression {
  /** Null for the expression the loader creates from a line aggregation_formula shortcut. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or text in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly generatedByLineShortcut: boolean;
  readonly references: SgReportReferences;
}

export interface SgReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: SgTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: SgReportFoldability;
  /** The line-level shortcut field, kept next to its generated expression. */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly SgReportExpression[];
}

export interface SgReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: SgTranslatedText;
  readonly expressionLabel: string;
  /** Null when the XML does not set it (the database default is monetary). */
  readonly figureType: string | null;
}

export interface SgTaxReport {
  readonly xmlid: string;
  readonly name: SgTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly SgReportColumn[];
  readonly lines: readonly SgReportLine[];
}

export const SG_TAX_REPORT: SgTaxReport = rawReport as unknown as SgTaxReport;
