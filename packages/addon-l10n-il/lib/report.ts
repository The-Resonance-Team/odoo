// Israel VAT report (PCN874) structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_il/data/account_tax_report_data.xml (197 lines): one
// account.report (vat_report), 1 account.report.column, 16 account.report.line
// and 18 expressions (12 XML account.report.expression records plus 6 created
// by the aggregation_formula inverse). Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface. See generate/report.ts for the loader semantics reproduced.
import rawReport from './report-bundle.json';

export type IlReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a verbatim formula reads, following the report engine's parsing. */
export interface IlReportReferences {
  /** Tax tag names read by a tax_tags formula (leading '-' dropped). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

export interface IlReportExpression {
  /** null for the expression created by a line's aggregation_formula shortcut. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim formula, including sign, spacing and parentheses. */
  readonly formula: string;
  readonly origin: 'xml' | 'aggregation_formula';
  readonly references: IlReportReferences;
}

export interface IlReportLine {
  readonly xmlid: string;
  /** Empty for the title lines, which carry no code. */
  readonly code: string;
  readonly name: { readonly en_US?: string; readonly he_IL?: string };
  /** Effective value: the XML value when set, else _compute_hierarchy_level. */
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  /** From the XML loader's auto_sequence counter in document order. */
  readonly sequence: number;
  readonly foldability: IlReportFoldability;
  readonly expressions: readonly IlReportExpression[];
}

export interface IlReportColumn {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string; readonly he_IL?: string };
  readonly expressionLabel: string;
  readonly figureType: string;
  readonly sequence: number;
}

export interface IlTaxReport {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string; readonly he_IL?: string };
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly IlReportColumn[];
  readonly lines: readonly IlReportLine[];
}

export interface IlReportProvenance {
  readonly odooCommit: string;
  readonly source: string;
}

const reportBundle = rawReport as {
  provenance: IlReportProvenance;
  report: IlTaxReport;
};

export const IL_REPORT_PROVENANCE: IlReportProvenance = reportBundle.provenance;
export const IL_TAX_REPORT: IlTaxReport = reportBundle.report;
