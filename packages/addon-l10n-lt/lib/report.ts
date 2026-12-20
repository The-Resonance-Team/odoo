// Lithuanian VAT declaration (FR0600) report structure (generated once;
// never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/report.ts from addons/l10n_lt/data/tax_report_data.xml (388
// lines). The records are account.report, account.report.column,
// account.report.line and account.report.expression only; the report engine
// that evaluates the formulas is not ported. Data lives in report.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (odoo/tools/convert.py:628, :662-666), a single
// counter of 10, 20, ... per file shared by every record of a model having a
// sequence field, in document order. `hierarchyLevel` reproduces
// _compute_hierarchy_level (account_report.py:468-475): a root line is 1 and a
// child is its parent plus 2. `foldability` reproduces _compute_foldability
// (account_report.py:490-502) with no groupby: children => always_unfolded,
// else aggregation/external => never_unfolded, else always_unfolded.
import type { LtTranslatedText } from './bundle';
import type { LtAggregationTerm, LtExternalFormula, LtTaxTagFormula } from './report-formula';
import rawReport from './report.json';

export type LtReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a formula reads, following the engine's model code. */
export interface LtReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

/** One account.report.expression with its parsed formula references. */
export interface LtReportExpression {
  readonly xmlid: string;
  /** The line that owns the expression. */
  readonly lineXmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly aggregationTerms: readonly LtAggregationTerm[];
  readonly taxTag: LtTaxTagFormula | null;
  readonly external: LtExternalFormula | null;
  readonly references: LtReportReferences;
}

export interface LtReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: LtTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: LtReportFoldability;
  readonly expressions: readonly LtReportExpression[];
}

export interface LtReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LtTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface LtTaxReport {
  readonly xmlid: string;
  readonly name: LtTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly availabilityCondition: string;
  readonly allowForeignVat: boolean;
  readonly sequence: number;
  readonly columns: readonly LtReportColumn[];
  readonly lines: readonly LtReportLine[];
}

interface LtReportData {
  readonly provenance: Record<string, unknown>;
  readonly reportOnlyTags: readonly string[];
  readonly report: LtTaxReport;
}

const data = rawReport as unknown as LtReportData;

export const LT_REPORT_PROVENANCE = data.provenance;
/**
 * Tax tag names the report formulas read but the tax template does not create;
 * the report expressions create them in Odoo, so this package carries none.
 */
export const LT_REPORT_ONLY_TAGS: readonly string[] = data.reportOnlyTags;
export const LT_TAX_REPORT: LtTaxReport = data.report;

/** Flatten a report's expressions in document order. */
export function ltReportExpressions(report: LtTaxReport): readonly LtReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}
