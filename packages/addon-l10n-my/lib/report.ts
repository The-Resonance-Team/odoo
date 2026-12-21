// Malaysia SST-02 tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_my/data/account_tax_report_data.xml (640 lines): 2 account.report,
// 6 account.report.column, 43 account.report.line and 47 account.report.expression
// records. Data lives in report.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// The XML sets sequence only once (the second report is 2): `sequence`
// reproduces Odoo's XML loader auto_sequence counter (10, 20, ... from one
// counter shared across every record of a model having a sequence field, in
// document order; odoo/tools/convert.py:628, :661-665). `foldability`
// reproduces _compute_foldability (addons/account/models/account_report.py:490-502)
// with no groupby on this report: children => always_unfolded, else
// aggregation/external => never_unfolded, else always_unfolded.
//
// `references` records what each verbatim formula reads: tax_tags formulas name
// a tax tag, optional leading '-' and whitespace normalized
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas are
// sums of line_code.expression_label terms (_get_aggregation_terms_details,
// account_report.py:972-995); account_codes formulas name account code prefixes
// (none in this file). External formulas are literals and record no references.
import type { MyTranslatedText } from './bundle';
import rawReport from './report.json';

export type MyReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MyReportReferences {
  /** Tax tag names read by a tax_tags formula. */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface MyReportExpression {
  readonly xmlid: string;
  readonly sequence: number;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range: the XML sets no date_scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: MyReportReferences;
}

export interface MyReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MyTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: MyReportFoldability;
  readonly expressions: readonly MyReportExpression[];
}

export interface MyReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MyTranslatedText;
  readonly expressionLabel: string;
  /** account.report.column.figure_type; the XML sets none, Odoo default monetary. */
  readonly figureType: string;
}

export interface MyTaxReport {
  readonly xmlid: string;
  readonly name: MyTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly MyReportColumn[];
  readonly lines: readonly MyReportLine[];
}

interface RawReportBundle {
  reports: MyTaxReport[];
}

/** The SST-02 (B2, C, D, E) report then the SST-02A (B) report. */
export const MY_TAX_REPORTS: readonly MyTaxReport[] = (rawReport as unknown as RawReportBundle)
  .reports;
