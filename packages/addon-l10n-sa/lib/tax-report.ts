// Saudi tax report structures (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_sa/data/account_tax_report_data.xml (252 lines, auto_sequence=1)
// and addons/l10n_sa/data/account_tax_report_withholding_data.xml (455 lines).
// Data lives in tax-report-data.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// `sequence` reproduces Odoo's XML-loader auto_sequence counter (10, 20, ...
// shared across records having a sequence field) only for the VAT Return, whose
// XML sets auto_sequence="1". The Withholding Return sets no auto_sequence, so
// its sequences stay null: Odoo applies field defaults this port does not claim.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for this data: an explicit XML value wins; children => always_unfolded; any
// aggregation/external expression => never_unfolded; else always_unfolded.
import rawReports from './tax-report-data.json';

export type SaReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface SaReportExpression {
  readonly xmlid: string;
  readonly label: string | null;
  /** Odoo engine: tax_tags or aggregation in these reports. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string | null;
  readonly subformula: string | null;
  readonly dateScope: string | null;
  readonly carryoverTarget: string | null;
}

export interface SaReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: string;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number | null;
  readonly foldability: SaReportFoldability;
  readonly expressions: readonly SaReportExpression[];
}

export interface SaReportColumn {
  readonly xmlid: string;
  readonly name: string;
  readonly expressionLabel: string;
  readonly sequence: number | null;
}

export interface SaTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly countryXmlid: string;
  readonly countryCode: string;
  readonly rootReportXmlid: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number | null;
  readonly columns: readonly SaReportColumn[];
  readonly lines: readonly SaReportLine[];
}

interface SaReportBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly reports: readonly SaTaxReport[];
}

const bundle = rawReports as unknown as SaReportBundle;

export const SA_TAX_REPORTS: readonly SaTaxReport[] = bundle.reports;
export const SA_VAT_REPORT: SaTaxReport = bundle.reports[0];
export const SA_WITHHOLDING_REPORT: SaTaxReport = bundle.reports[1];

/** The tag name a tax_tags formula reads: leading '-' and whitespace normalized. */
export function taxTagNameOfExpression(expression: SaReportExpression): string | null {
  if (expression.engine !== 'tax_tags' || !expression.formula) return null;
  return expression.formula.trim().replace(/^-/, '').trim();
}

/** The line codes an aggregation formula reads: each `code.label` term. */
export function aggregationLineCodesOfExpression(
  expression: SaReportExpression,
): readonly string[] {
  if (expression.engine !== 'aggregation' || !expression.formula) return [];
  const codes: string[] = [];
  for (const term of expression.formula.split(/[+-]/)) {
    const match = /^\s*([A-Za-z0-9_]+)\.[A-Za-z0-9_]+\s*$/.exec(term);
    if (match) codes.push(match[1]);
  }
  return codes;
}

/** Distinct tax tag names read by the reports, sorted. */
export function saReportTaxTagNames(
  reports: readonly SaTaxReport[] = SA_TAX_REPORTS,
): readonly string[] {
  const names = new Set<string>();
  for (const report of reports) {
    for (const line of report.lines) {
      for (const expression of line.expressions) {
        const name = taxTagNameOfExpression(expression);
        if (name) names.add(name);
      }
    }
  }
  return [...names].sort();
}

/** Distinct line codes read by aggregation expressions, sorted. */
export function saReportAggregationLineCodes(
  reports: readonly SaTaxReport[] = SA_TAX_REPORTS,
): readonly string[] {
  const codes = new Set<string>();
  for (const report of reports) {
    for (const line of report.lines) {
      for (const expression of line.expressions) {
        for (const code of aggregationLineCodesOfExpression(expression)) codes.add(code);
      }
    }
  }
  return [...codes].sort();
}

/** Report tag names with no matching tax tag in the chart bundle. */
export function missingTaxTags(
  knownTags: readonly string[],
  reports: readonly SaTaxReport[] = SA_TAX_REPORTS,
): readonly string[] {
  const known = new Set(knownTags);
  return saReportTaxTagNames(reports).filter((name) => !known.has(name));
}

/** Aggregation line codes that no line of the same report defines. */
export function missingReportLineCodes(report: SaTaxReport): readonly string[] {
  const defined = new Set(
    report.lines.map((line) => line.code).filter((code): code is string => code !== null),
  );
  const referenced = new Set<string>();
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      for (const code of aggregationLineCodesOfExpression(expression)) referenced.add(code);
    }
  }
  return [...referenced].filter((code) => !defined.has(code)).sort();
}
