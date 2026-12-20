// Denmark VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_dk/data/account_tax_report_data.xml (248 lines): one
// account.report (account_tax_report_skat_dk), 1 account.report.column, 21
// account.report.line and 17 account.report.expression records. Data lives in
// report-bundle.json; this file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter, shared across sequenced models in document order.
// `foldability` reproduces _compute_foldability (account_report.py): children
// => always_unfolded, else aggregation/external => never_unfolded, else
// always_unfolded.
import type { DkTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type DkReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface DkReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface DkReportExpression {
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
  readonly references: DkReportReferences;
}

export interface DkReportLine {
  readonly xmlid: string;
  /** XML code, or null when the line sets none. */
  readonly code: string | null;
  readonly name: DkTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: DkReportFoldability;
  /** XML aggregation_formula, verbatim, or null. */
  readonly aggregationFormula: string | null;
  /** Line codes read by aggregationFormula. */
  readonly aggregationLineCodes: readonly string[];
  readonly expressions: readonly DkReportExpression[];
}

export interface DkReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: DkTranslatedText;
  readonly expressionLabel: string;
  /** account_report.py:1051: default 'monetary', required. */
  readonly figureType: string;
}

export interface DkTaxReport {
  readonly xmlid: string;
  readonly name: DkTranslatedText;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly DkReportColumn[];
  readonly lines: readonly DkReportLine[];
}

export interface DkReportBundleCounts {
  readonly report: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagNames: number;
  readonly aggregationLineCodes: number;
}

const reportBundle = rawReport as unknown as {
  provenance: Record<string, unknown>;
  counts: DkReportBundleCounts;
  report: DkTaxReport;
};

export const DK_REPORT_PROVENANCE = reportBundle.provenance;
export const DK_REPORT_COUNTS = reportBundle.counts;
export const DK_TAX_REPORT: DkTaxReport = reportBundle.report;
