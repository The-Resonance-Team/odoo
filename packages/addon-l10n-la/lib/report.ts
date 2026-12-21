// Laos VAT Return (01/ອມພ) tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_la/data/account_tax_report_data.xml (498 lines): one
// account.report (l10n_la_tax_report), 4 account.report.column, 26
// account.report.line and 49 account.report.expression records. Data lives in
// report-bundle.json; this file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (one counter for the whole file, +10 for every record
// whose model has a sequence field, in document order;
// odoo/tools/convert.py:472-475, :628-666). `foldability` reproduces
// _compute_foldability (account_report.py:490-502): children => always
// unfolded, else aggregation/external => never unfolded, else always
// unfolded. `hierarchyLevel` is the XML value.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag (formula.lstrip('-'),
// account_account_tag.py:87-95); aggregation formulas are sums of
// line_code.expression_label terms (_get_aggregation_terms_details,
// account_report.py:972-995); account_codes formulas name account code
// prefixes (none in this file).
import type { LaTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type LaReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a verbatim formula reads. */
export interface LaReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface LaReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: LaReportReferences;
}

export interface LaReportLine {
  readonly xmlid: string;
  /** The form line number, when the line has one (sections do not). */
  readonly code: string | null;
  readonly name: LaTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: LaReportFoldability;
  readonly expressions: readonly LaReportExpression[];
}

export interface LaReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LaTranslatedText;
  readonly expressionLabel: string;
  /** Null when the XML sets none; Odoo's field default then applies. */
  readonly figureType: string | null;
}

export interface LaTaxReport {
  readonly xmlid: string;
  readonly name: LaTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  /** XML eval="1" on allow_foreign_vat, converted to a Boolean. */
  readonly allowForeignVat: boolean;
  /** XML eval="True" on only_tax_exigible. */
  readonly onlyTaxExigible: boolean;
  readonly defaultOpeningDateFilter: string;
  readonly filterMultiCompany: string;
  readonly columns: readonly LaReportColumn[];
  readonly lines: readonly LaReportLine[];
}

const data = rawReport as unknown as { readonly report: LaTaxReport };

export const LA_TAX_REPORT: LaTaxReport = data.report;
