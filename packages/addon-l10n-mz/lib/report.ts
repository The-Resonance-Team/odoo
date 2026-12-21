// Mozambique tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/report.ts, addons/l10n_mz/data/tax_report.xml (308 lines): one
// account.report (Tax Report), one account.report.column (Balance) and 33
// account.report.line records with 23 expressions (19 explicit
// account.report.expression records plus 4 aggregation expressions created by
// the aggregation_formula inverse). Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// sequence reproduces the XML loader auto_sequence counter
// (odoo/tools/convert.py:473, :662-666): report 10, column 20, lines 30-350 in
// depth-first document order. hierarchyLevel reproduces _compute_hierarchy_level
// (account_report.py:468-475). foldability reproduces _compute_foldability
// (account_report.py:489-502); this report sets no groupby. references records
// what each verbatim formula reads: tax_tags tag names
// (account_account_tag.py:87-95) and aggregation line codes
// (_get_aggregation_terms_details, account_report.py:972-995).
import rawReport from './report-bundle.json';
import type { MzTranslatedText } from './bundle';

export type MzReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MzReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface MzReportExpression {
  /** XML record id; null for an expression created by a formula inverse. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range; this XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: MzReportReferences;
}

export interface MzReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: MzTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: MzReportFoldability;
  readonly expressions: readonly MzReportExpression[];
}

export interface MzReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MzTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string | null;
}

export interface MzTaxReport {
  readonly xmlid: string;
  readonly name: MzTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly MzReportColumn[];
  readonly lines: readonly MzReportLine[];
}

export interface MzReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly rootLines: number;
  readonly expressions: number;
  readonly explicitExpressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
  readonly tagNames: number;
  readonly aggregationLineCodes: number;
}

interface MzRawReport {
  readonly counts: MzReportCounts;
  readonly report: MzTaxReport;
}

const bundle = rawReport as unknown as MzRawReport;

export const MZ_TAX_REPORT: MzTaxReport = bundle.report;
export const MZ_REPORT_COUNTS: MzReportCounts = bundle.counts;
