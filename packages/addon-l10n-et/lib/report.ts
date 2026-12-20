// Ethiopia Tax Report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_et/data/account_tax_report_data.xml (301 lines): one
// account.report (tax_report), 1 account.report.column, 29 account.report.line
// and 20 explicit account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared by the records of a top-level
// record whose model has a sequence field; odoo/tools/convert.py:620-630,
// :660-666), so the report is 10, the column 20 and the records below it
// 30-510 in depth-first document order.
//
// `hierarchyLevel` reproduces _compute_hierarchy_level
// (account_report.py:468-475): the XML sets 0 on the seven top-level lines, a
// child of a level-0 line is 3, and a child of a non-zero line is +2 (so the
// two grandchildren are 5).
// `foldability` reproduces _compute_foldability (account_report.py:489-502)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded (no groupby is set). Every ET line is
// always_unfolded.
//
// The aggregation_formula shortcut on a line is an inverse field
// (account_report.py:458, :581-582): it creates an account.report.expression
// with label 'balance', engine 'aggregation' and the formula text
// (:593-620). Those 9 expressions have no XML id and the Integer sequence
// default 0, so they are recorded with `xmlid: null` and `sequence: 0`.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, with leading '-' stripped
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995). No
// account_codes expression exists in this report.
import rawReport from './report-bundle.json';

/** Odoo's foldability value for a report line. */
export type EtReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a formula reads, resolved from the verbatim formula. */
export interface EtReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** One `account.report.expression` row, explicit or created by a shortcut. */
export interface EtReportExpression {
  /** The XML id; null when the line's aggregation_formula inverse created it. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range: the XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  /** auto_sequence value; 0 for a shortcut-created expression. */
  readonly sequence: number;
  readonly references: EtReportReferences;
}

/** One `account.report.line` row. */
export interface EtReportLine {
  readonly xmlid: string;
  /** The XML code; null on the seven top-level lines, which set none. */
  readonly code: string | null;
  readonly name: string;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: EtReportFoldability;
  /** The line's aggregation_formula shortcut, verbatim; null when absent. */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly EtReportExpression[];
}

/** One `account.report.column` row. */
export interface EtReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
  /** Odoo's default monetary figure type: the XML sets none. */
  readonly figureType: string;
}

/** The Tax Report header and its line tree. */
export interface EtTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly EtReportColumn[];
  readonly lines: readonly EtReportLine[];
}

/** The Tax Report of l10n_et (data/account_tax_report_data.xml). */
export const ET_TAX_REPORT: EtTaxReport = rawReport as unknown as EtTaxReport;
