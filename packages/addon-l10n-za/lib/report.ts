// South Africa VAT tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_za/data/account_tax_report_data.xml (290 lines): one
// account.report (tax_report), one account.report.column, 28
// account.report.line and 21 account.report.expression records, plus 7
// aggregation_formula shortcuts. Data lives in report-bundle.json (generated
// deployment data, not linted source); this file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:473, :662-666), so the report
// is 10, the column 20 and lines 30-300 in depth-first document order.
// `hierarchyLevel` is the XML value when given, else Odoo's
// _compute_hierarchy_level (account_report.py:468-475). `foldability`
// reproduces _compute_foldability (account_report.py:490-502) for this data:
// children => always_unfolded, else an aggregation/external expression =>
// never_unfolded, else always_unfolded. The aggregation_formula shortcut
// creates an aggregation expression through its inverse
// (account_report.py:581-...); that ORM loading is out of scope, so the
// verbatim `aggregationFormula` stays on the line and its line-code
// references are included in the line references.
//
// `references` records what each formula reads, following the model code:
// tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95);
// aggregation formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (none in this report).
//
// The report's filter/option fields that the XML does not set keep computed
// defaults that depend on the root report (_compute_report_option_filter,
// account_report.py:234-251); they are not represented here.
import type { ZaTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

/** Odoo foldability of a report line. */
export type ZaReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a report formula reads. */
export interface ZaReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** One account.report.expression record. */
export interface ZaReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ZaReportReferences;
}

/** One account.report.line record with its explicit expressions. */
export interface ZaReportLine {
  readonly xmlid: string;
  /** Null when the XML sets no code (Odoo Char default False). */
  readonly code: string | null;
  readonly name: ZaTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: ZaReportFoldability;
  /** Verbatim aggregation_formula shortcut; null when absent. */
  readonly aggregationFormula: string | null;
  /** Union of the expression references and the aggregation formula references. */
  readonly references: ZaReportReferences;
  readonly expressions: readonly ZaReportExpression[];
}

/** One account.report.column record. */
export interface ZaReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: ZaTranslatedText;
  readonly expressionLabel: string;
  /** account_report.py:1051: required, defaults to monetary. */
  readonly figureType: string;
}

/** The ZA Tax Report as the XML loader would represent it. */
export interface ZaTaxReport {
  readonly xmlid: string;
  readonly name: ZaTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly ZaReportColumn[];
  readonly lines: readonly ZaReportLine[];
}

export const ZA_TAX_REPORT: ZaTaxReport = rawReport as unknown as ZaTaxReport;
