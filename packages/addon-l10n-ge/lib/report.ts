// Georgia VAT Report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ge/data/account_tax_report_data.xml (693 lines): one
// account.report (tax_report_ge, "VAT Report"), 2 account.report.column,
// 42 account.report.line and 67 account.report.expression records. Data lives
// in report-bundle.json (generated deployment data, not linted source); this
// file is its typed surface. Regenerate with generate/report.ts.
//
// The XML sets no sequence: sequence reproduces Odoo's XML loader auto_sequence
// counter (10, 20, ... shared by the records of a top-level record whose model
// has a sequence field; odoo/tools/convert.py:620-630, :660-666), so the report
// is 10, the columns 20-30 and the 109 line/expression records 40-1120 in
// depth-first document order.
//
// hierarchyLevel is the XML value: account.report.line.hierarchy_level is a
// stored compute with readonly=False (account_report.py:420-427, :468-475), so
// an explicit XML value wins; every line in this report sets one. foldability
// reproduces _compute_foldability (account_report.py:489-502): children =>
// always_unfolded; else aggregation/external => never_unfolded; else
// always_unfolded (the report sets no groupby).
import rawReport from './report-bundle.json';

import type { GeTranslatedText } from './bundle';

/** Odoo's foldability value for a report line. */
export type GeReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a formula reads, resolved from the verbatim formula. */
export interface GeReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

/** One `account.report.expression` row. */
export interface GeReportExpression {
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Null unless the XML sets it (the two external expressions set monetary). */
  readonly figureType: string | null;
  /** Odoo default strict_range: the XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly sequence: number;
  readonly references: GeReportReferences;
}

/** One `account.report.line` row. */
export interface GeReportLine {
  readonly xmlid: string;
  /** The XML code; null on the four top-level group lines, which set none. */
  readonly code: string | null;
  readonly name: GeTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: GeReportFoldability;
  readonly expressions: readonly GeReportExpression[];
}

/** One `account.report.column` row. */
export interface GeReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
  /** Odoo's default monetary figure type: the XML sets none. */
  readonly figureType: string;
}

/** The VAT Report header and its line tree. */
export interface GeTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  /** Tax tag names the report reads but no GE tax defines (gap: 26(B), 26(T)). */
  readonly reportOnlyTags: readonly string[];
  /** GE tax tag names no report expression reads (none at the pinned data). */
  readonly bundleOnlyTags: readonly string[];
  readonly columns: readonly GeReportColumn[];
  readonly lines: readonly GeReportLine[];
}

/** The VAT Report of l10n_ge (data/account_tax_report_data.xml). */
export const GE_TAX_REPORT: GeTaxReport = rawReport as unknown as GeTaxReport;
