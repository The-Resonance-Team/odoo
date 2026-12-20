// Greek tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_gr/data/account_tax_report_data.xml: one account.report
// (tax_report), 1 account.report.column, 64 account.report.line and 73
// account.report.expression records, plus 7 aggregation expressions created
// by the `aggregation_formula` shortcut inverse at load time.
// Data lives in report-bundle.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// `sequence` reproduces Odoo's XML loader auto_sequence counter
// (odoo/tools/convert.py:628, :662-666): one counter for the file, +10 per
// record of a model with a sequence field, in document order. The report is
// 10, the column 20 and the 64 lines 30-660; expressions have no sequence
// field (account_report.py:54, :441, :1048).
import type { GrTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type GrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** Where a row comes from: an XML record or a load-time shortcut inverse. */
export type GrReportExpressionSource = 'xml' | 'aggregation_formula';

export interface GrReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in this report). */
  readonly accountCodes: readonly string[];
}

export interface GrReportExpression {
  /** Odoo xmlid, null for an expression created by a shortcut inverse. */
  readonly xmlid: string | null;
  readonly source: GrReportExpressionSource;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim formula; shortcut formulas keep Odoo's lstrip-only normalization. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: GrReportReferences;
}

export interface GrReportLine {
  readonly xmlid: string;
  /** Null when the XML sets no code (Odoo Char is then NULL, not ''). */
  readonly code: string | null;
  readonly name: GrTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  /** _compute_foldability for this report (account_report.py:490-502). */
  readonly foldability: GrReportFoldability;
  /** The XML shortcut field, verbatim; null when absent. */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly GrReportExpression[];
}

export interface GrReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: GrTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default 'monetary' when the XML sets none. */
  readonly figureType: string;
}

export interface GrTaxReport {
  readonly xmlid: string;
  readonly module: string;
  readonly name: GrTranslatedText;
  /** base.gr */
  readonly countryRef: string;
  /** account.generic_tax_report */
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly GrReportColumn[];
  readonly lines: readonly GrReportLine[];
}

const reportBundle = rawReport as unknown as { report: GrTaxReport };

export const GR_TAX_REPORT: GrTaxReport = reportBundle.report;

/**
 * Distinct tax tag names the report formulas read, in first-seen order
 * (tax_tags expressions, account_account_tag.py:87-95).
 */
export function grReportTagNames(report: GrTaxReport = GR_TAX_REPORT): string[] {
  return distinct(
    report.lines.flatMap((line) => line.expressions.flatMap((e) => e.references.tags)),
  );
}

/**
 * Distinct report line codes the aggregation formulas read, in first-seen
 * order (aggregation expressions, account_report.py:972-995).
 */
export function grReportLineCodes(report: GrTaxReport = GR_TAX_REPORT): string[] {
  return distinct(
    report.lines.flatMap((line) => line.expressions.flatMap((e) => e.references.lineCodes)),
  );
}

function distinct(values: readonly string[]): string[] {
  return [...new Set(values)];
}
