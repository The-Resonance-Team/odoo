// Tanzania tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_tz_account/data/account_tax_report_data.xml (320 lines): one
// account.report (tax_report), 3 account.report.column, 19 account.report.line
// and 30 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface; generate/report.ts documents every Odoo rule reproduced.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across records of a model having a
// sequence field: report 10, columns 20-40, lines 50-230 in depth-first
// document order; expressions have no sequence field). `hierarchyLevel` is the
// stored value: the XML sets 0 on the four top-level lines and the recursive
// compute gives 3 to their children. `foldability` reproduces
// _compute_foldability for this report. `references` records what each verbatim
// formula reads: tax tag names for tax_tags formulas (leading '-' removed) and
// line codes for aggregation formulas.
//
// The taxable-supplies amount expression sets `engine` twice in the XML
// (external, then tax_tags); Odoo applies fields in document order, so the
// recorded engine is the last one, tax_tags, with formula 03.tax.
import rawReport from './report-bundle.json';

export type TzReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface TzReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface TzReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and whitespace. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: TzReportReferences;
}

export interface TzReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: TzReportFoldability;
  readonly expressions: readonly TzReportExpression[];
}

export interface TzReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
  /** Odoo default monetary; the XML sets none. */
  readonly figureType: string;
}

export interface TzTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly TzReportColumn[];
  readonly lines: readonly TzReportLine[];
}

export const TZ_TAX_REPORT: TzTaxReport = rawReport as unknown as TzTaxReport;
