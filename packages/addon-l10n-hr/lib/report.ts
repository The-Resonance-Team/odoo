// Croatia PDV tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_hr/data/account_tax_report_data.xml by generate/report.ts: one
// account.report (tax_report), 2 account.report.column, 54 account.report.line
// and 85 account.report.expression records. Data lives in report.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML-loader
// auto_sequence counter (odoo/tools/convert.py:628, :662-666), so the report is
// 10, columns 20-30 and lines 40-570 in depth-first document order.
// `hierarchyLevel` is the effective value (XML value when set, else
// _compute_hierarchy_level, account_report.py:468-475); `foldability`
// reproduces _compute_foldability (account_report.py:490-502) with no groupby.
// `references` records what each verbatim formula reads: tax tag names
// (account_account_tag.py:87-95), aggregation line codes
// (account_report.py:972-995) and account code prefixes
// (ACCOUNT_CODES_ENGINE_TERM_REGEX, account_report.py:30-35).
import type { HrTranslatedText } from './bundle';
import rawReport from './report.json';

export type HrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface HrReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface HrReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or account_codes in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range; the XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: HrReportReferences;
}

export interface HrReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: HrTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: HrReportFoldability;
  readonly expressions: readonly HrReportExpression[];
}

export interface HrReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: HrTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default monetary; the XML sets no figure type. */
  readonly figureType: string;
}

export interface HrTaxReport {
  readonly xmlid: string;
  readonly name: HrTranslatedText;
  readonly rootReportRef: string;
  readonly countryRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly HrReportColumn[];
  readonly lines: readonly HrReportLine[];
}

export const HR_TAX_REPORT: HrTaxReport = (rawReport as { report: HrTaxReport }).report;
