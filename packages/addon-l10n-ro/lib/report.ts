// Romania VAT report (D300) structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ro/data/account_tax_report_data.xml by generate/report.ts: one
// account.report (tax_report), 1 account.report.column, 84 account.report.line
// and 66 account.report.expression records plus 18 aggregation expressions
// created by the aggregation_formula shortcut (84 expressions in total).
// Data lives in report-bundle.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:628, :662-666), so the report
// is 10, the column 20 and the lines 30-860 in document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded. `hierarchyLevel` reproduces
// _compute_hierarchy_level (account_report.py:474-480): root 1, then +3 from a
// level-0 parent or +2 otherwise.
//
// `references` records what each verbatim formula reads: tax_tags formulas
// name a tax tag, optional leading '-' and whitespace normalized
// (account_account_tag.py:87-95); aggregation formulas are sums of
// line_code.expression_label terms (account_report.py:972-995).
import rawReport from './report-bundle.json';

import type { RoTranslatedText } from './bundle';

export type RoReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface RoReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in this report). */
  readonly accountCodes: readonly string[];
}

export interface RoReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: RoReportReferences;
}

export interface RoReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: RoTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: RoReportFoldability;
  readonly expressions: readonly RoReportExpression[];
  readonly childXmlids: readonly string[];
}

export interface RoReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: RoTranslatedText;
  readonly expressionLabel: string;
}

export interface RoVatReport {
  readonly xmlid: string;
  readonly name: RoTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly RoReportColumn[];
  readonly lines: readonly RoReportLine[];
}

export const RO_VAT_REPORT: RoVatReport = rawReport as unknown as RoVatReport;

export function roReportLines(report: RoVatReport = RO_VAT_REPORT): readonly RoReportLine[] {
  return report.lines;
}

export function roReportExpressions(
  report: RoVatReport = RO_VAT_REPORT,
): readonly RoReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}

export function roReportLineByCode(
  code: string,
  report: RoVatReport = RO_VAT_REPORT,
): RoReportLine | undefined {
  return report.lines.find((line) => line.code === code);
}

/** Distinct tag names read by tax_tags formulas, in first-seen order. */
export function roReportTagReferences(report: RoVatReport = RO_VAT_REPORT): readonly string[] {
  const seen = new Set<string>();
  for (const expression of roReportExpressions(report)) {
    for (const tag of expression.references.tags) seen.add(tag);
  }
  return [...seen];
}

/** Distinct line codes read by aggregation formulas, in first-seen order. */
export function roReportAggregationLineCodes(
  report: RoVatReport = RO_VAT_REPORT,
): readonly string[] {
  const seen = new Set<string>();
  for (const expression of roReportExpressions(report)) {
    for (const code of expression.references.lineCodes) seen.add(code);
  }
  return [...seen];
}
