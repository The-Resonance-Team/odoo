// Belgium VAT Return report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_be/data/account_tax_report_data.xml: one account.report
// (tax_report_vat), 1 account.report.column, 41 account.report.line and 56
// account.report.expression records, plus the 2 balance expressions the
// aggregation_formula shortcut creates on lines c46 and c48
// (_create_report_expression, account_report.py:589-625): 58 in total. Data
// lives in report-bundle.json (generated deployment data, not linted source);
// this file is its typed surface.
//
// The XML sets no sequence: sequence reproduces Odoo's XML-loader
// auto_sequence counter (convert.py:472-475, :628, :661-666), one counter
// shared by every record of a model having a sequence field in document
// order. foldability is the XML value or _compute_foldability
// (account_report.py:490-502). references records what each verbatim formula
// reads: tax tag names for tax_tags (leading '-' stripped, as
// _get_tax_tags_domain does at account_account_tag.py:87-95), line codes for
// aggregation (_get_aggregation_terms_details, account_report.py:969-992),
// and account code prefixes for account_codes (none in this report).
import type { BeTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type BeReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface BeReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface BeReportExpression {
  /** null when a formula shortcut created it (_create_report_expression): no XML record exists. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: BeReportReferences;
}

export interface BeReportLine {
  readonly xmlid: string;
  /** null for the balance lines 71/72, which have no code in the XML. */
  readonly code: string | null;
  readonly name: BeTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: BeReportFoldability;
  readonly expressions: readonly BeReportExpression[];
}

export interface BeReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BeTranslatedText;
  readonly expressionLabel: string;
  /** account.report.column.figure_type, default 'monetary'. */
  readonly figureType: string;
}

export interface BeTaxReport {
  readonly xmlid: string;
  readonly name: BeTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly BeReportColumn[];
  readonly lines: readonly BeReportLine[];
}

interface BeReportBundle {
  readonly report: BeTaxReport;
}

export const BE_TAX_REPORT: BeTaxReport = (rawReport as unknown as BeReportBundle).report;
