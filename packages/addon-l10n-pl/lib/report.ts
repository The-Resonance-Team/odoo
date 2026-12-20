// Poland VAT tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_pl/data/account_tax_report_data.xml (628 lines): one
// account.report (tax_report), 1 account.report.column and 47
// account.report.line records carrying 50 explicit account.report.expression
// records (42 tax_tags, 5 aggregation, 3 external). Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:473, :662-666), so the report
// is 10, the column 20 and the lines 30-490 in depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded (no groupby is set here).
//
// The header values the XML does not set are the model defaults or the values
// inherited from account.generic_tax_report (the root report): tax_units and
// previous_return_period come from account/data/account_reports_data.xml:6-11
// via _compute_report_option_filter (account_report.py:234-251); the booleans
// are the field defaults documented there.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95);
// aggregation formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (none in this file). Text and external
// formulas are literal strings, so they record no references.
//
// `aggregationFormula` is the line's XML aggregation_formula shortcut. At
// load time its inverse (_inverse_aggregation_formula,
// account_report.py:583-585) creates an extra `balance` aggregation
// expression, so those expressions are not listed under `expressions` but
// their terms still resolve against line codes.
import type { PlTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type PlReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface PlReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface PlReportExpression {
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
  readonly references: PlReportReferences;
}

export interface PlReportLine {
  readonly xmlid: string;
  /** null for the two total lines the XML gives no code (Razem C/D). */
  readonly code: string | null;
  readonly name: PlTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: PlReportFoldability;
  /** XML aggregation_formula shortcut; null when absent or eval="False". */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly PlReportExpression[];
}

export interface PlReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: PlTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface PlTaxReport {
  readonly xmlid: string;
  readonly name: PlTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly searchBar: boolean;
  readonly loadMoreLimit: number;
  readonly defaultOpeningDateFilter: string;
  readonly filterDateRange: boolean;
  readonly filterUnfoldAll: boolean;
  readonly filterGrowthComparison: boolean;
  readonly filterPeriodComparison: boolean;
  readonly filterJournals: boolean;
  readonly filterPartner: boolean;
  readonly filterShowDraft: boolean;
  readonly filterUnreconciled: boolean;
  readonly filterMultiCompany: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly PlReportColumn[];
  readonly lines: readonly PlReportLine[];
}

export const PL_TAX_REPORT: PlTaxReport = rawReport as unknown as PlTaxReport;
