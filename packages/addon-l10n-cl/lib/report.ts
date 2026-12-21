// Chile tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_cl/data/account_tax_report_data.xml (374 lines): one
// account.report (tax_report), 1 account.report.column and 32
// account.report.line records, each with one account.report.expression.
// Data lives in report-bundle.json; this file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter shared by the models with a sequence field
// (odoo/tools/convert.py), so the report is 10, the column 20 and the lines
// 30-340 in depth-first document order. `foldability` reproduces
// _compute_foldability (account_report.py:490-502) for this data: every line
// has tax_tags expressions only, so a line with children is always_unfolded
// and every leaf is always_unfolded too.
import rawReport from './report-bundle.json';

export interface ClReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine; every expression of this report is tax_tags. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  /** Tax tag names a tax_tags formula reads (leading '-' and whitespace normalized). */
  readonly references: readonly string[];
}

export interface ClReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: Readonly<Record<string, string>>;
  readonly parentXmlid: string | null;
  /** hierarchy_level as written in the XML (0 when absent). */
  readonly xmlHierarchyLevel: number;
  readonly sequence: number;
  readonly foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly expressions: readonly ClReportExpression[];
}

export interface ClReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: Readonly<Record<string, string>>;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface ClTaxReport {
  readonly xmlid: string;
  readonly name: Readonly<Record<string, string>>;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean | null;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly ClReportColumn[];
  readonly lines: readonly ClReportLine[];
}

export const CL_TAX_REPORT: ClTaxReport = rawReport as unknown as ClTaxReport;

/**
 * Odoo's recursive _compute_hierarchy_level (account_report.py:455-475): a
 * root line is 1; a child is the parent's level plus 2, or plus 3 when the
 * parent's stored level is still 0. Explicit XML levels are kept for roots,
 * since Odoo only computes a value that is not already set.
 */
export function hierarchyLevels(report: ClTaxReport = CL_TAX_REPORT): ReadonlyMap<string, number> {
  const byXmlid = new Map(report.lines.map((line) => [line.xmlid, line]));
  const levels = new Map<string, number>();
  const resolve = (xmlid: string): number => {
    const cached = levels.get(xmlid);
    if (cached !== undefined) return cached;
    const line = byXmlid.get(xmlid);
    if (!line) return 0;
    let level = line.xmlHierarchyLevel;
    if (line.parentXmlid) {
      const parentLevel = resolve(line.parentXmlid);
      level = parentLevel + (parentLevel === 0 ? 3 : 2);
    } else if (level === 0) {
      level = 1;
    }
    levels.set(xmlid, level);
    return level;
  };
  for (const line of report.lines) resolve(line.xmlid);
  return levels;
}

/** Distinct tax tag names the report formulas read, in document order. */
export function reportTagReferences(report: ClTaxReport = CL_TAX_REPORT): readonly string[] {
  const seen = new Set<string>();
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      for (const reference of expression.references) seen.add(reference);
    }
  }
  return [...seen];
}
