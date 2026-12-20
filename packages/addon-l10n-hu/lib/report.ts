// Hungary tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_hu/data/account_tax_report_data.xml (462 lines): one
// account.report (tax_report), 1 account.report.column, 31
// account.report.line and 41 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record;
// odoo/tools/convert.py:628), so the report is 10, the column 20 and the
// lines/expressions 30-740 in depth-first document order. `foldability`
// reproduces account.report.line._compute_foldability
// (addons/account/models/account_report.py:490-502) for this report.
// Formulas are whitespace-normalized but otherwise verbatim, signs included.
import type { HuTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type HuReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface HuReportExpression {
  readonly xmlid: string;
  /** Owning line; every expression of this report is nested under a line. */
  readonly lineXmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Whitespace-normalized XML formula, sign included. */
  readonly formula: string;
  readonly sequence: number;
}

export interface HuReportLine {
  readonly xmlid: string;
  /** Null for the two top-level sections (Tax base, VAT payable/recoverable). */
  readonly code: string | null;
  readonly name: HuTranslatedText;
  readonly hierarchyLevel: number;
  readonly sequence: number;
  readonly parentXmlid: string | null;
  /** The aggregation_formula shortcut, expanded by Odoo into expressions. */
  readonly aggregationFormula: string | null;
  readonly foldability: HuReportFoldability;
  readonly childXmlids: readonly string[];
  readonly expressions: readonly HuReportExpression[];
}

export interface HuReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: HuTranslatedText;
  readonly expressionLabel: string;
}

export interface HuReportHeader {
  readonly xmlid: string;
  readonly name: HuTranslatedText;
  readonly rootReportXmlid: string | null;
  readonly countryXmlid: string | null;
  readonly allowForeignVat: boolean | null;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
}

export interface HuReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
}

export interface HuTaxReport {
  readonly provenance: Record<string, unknown>;
  readonly counts: HuReportCounts;
  readonly report: HuReportHeader;
  readonly columns: readonly HuReportColumn[];
  readonly lines: readonly HuReportLine[];
  readonly expressions: readonly HuReportExpression[];
}

export const HU_TAX_REPORT: HuTaxReport = rawReport as unknown as HuTaxReport;

/** Line by its report code, for the codes the aggregation formulas reference. */
export function huReportLineByCode(code: string): HuReportLine | undefined {
  return HU_TAX_REPORT.lines.find((line) => line.code === code);
}
