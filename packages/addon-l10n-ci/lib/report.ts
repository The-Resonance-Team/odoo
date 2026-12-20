// Ivory Coast VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ci/data/account_tax_report_data.xml: one account.report
// (account_tax_report_ci), 2 account.report.column, 23 account.report.line and
// 40 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML root has no auto_sequence attribute, so Odoo's XML loader assigns no
// sequence (odoo/tools/convert.py:473-475, :661-665) and every sequence is the
// account.report* Integer default 0. `hierarchyLevel` reproduces
// _compute_hierarchy_level (account_report.py:468-478): 1 at the root, +3 below
// a root line, +2 below anything deeper. `foldability` reproduces
// _compute_foldability (account_report.py:490-502) with no groupby in this
// report: children => always_unfolded, else an aggregation/external expression
// => never_unfolded, else always_unfolded. figure_type 'monetary' and
// date_scope 'strict_range' are field defaults.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, formula.lstrip('-')
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (ACCOUNT_CODES_ENGINE_TERM_REGEX,
// account_report.py:30-35; none in this report). Text and external formulas
// are literal strings, so they record no references.
//
// The fr_FR names are the XML's declared `name@fr` translations: Odoo's XML
// loader skips field@lang entries (convert.py:415-416), and the translation
// import applies them, not the report loader.
import type { CiTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

/** Odoo's foldability value for a report line. */
export type CiReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a formula reads, resolved from the verbatim formula. */
export interface CiReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** One `account.report.expression` row. */
export interface CiReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: CiReportReferences;
}

/** One `account.report.line` row. */
export interface CiReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: CiTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: CiReportFoldability;
  readonly expressions: readonly CiReportExpression[];
}

/** One `account.report.column` row. */
export interface CiReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CiTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/** The VAT report header and its line tree. */
export interface CiTaxReport {
  readonly xmlid: string;
  readonly name: CiTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly CiReportColumn[];
  readonly lines: readonly CiReportLine[];
}

/** The VAT Report (Déclaration TVA) of l10n_ci. */
export const CI_TAX_REPORT: CiTaxReport = rawReport as unknown as CiTaxReport;
