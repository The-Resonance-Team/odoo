// Tunisia Tax Report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_tn/data/tax_report.xml (465 lines): 1 account.report
// (tax_report), 3 account.report.column, 30 account.report.line and 39
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML root is <odoo> without auto_sequence, so the loader assigns no
// sequence (odoo/tools/convert.py:661-666): every sequence is the Integer
// default 0 and display order is depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502):
// children => always_unfolded, else aggregation/external => never_unfolded,
// else always_unfolded. `hierarchyLevel` is the XML value when set, else
// _compute_hierarchy_level (account_report.py:468-475). Header flags are the
// stored compute defaults of account_report.py:88-330; because the report has
// root_report_id account.generic_tax_report, _compute_report_option_filter
// (account_report.py:234) copies the generic report's values
// (filter_multi_company tax_units, default_opening_date_filter
// previous_return_period, use_fiscal_periods False, only_tax_exigible True).
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tags_create_vals, account_report.py:1009-1016;
// _get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:969-995); account_codes
// formulas name account code prefixes (none in this file). Text and external
// formulas are literal strings, so they record no references.
import type { TnTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type TnReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface TnReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface TnReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign, newlines and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range: the XML sets no date_scope (account_report.py:694). */
  readonly dateScope: string;
  /** The XML sets no carryover_target (account_report.py:713). */
  readonly carryoverTarget: string | null;
  readonly references: TnReportReferences;
}

export interface TnReportLine {
  readonly xmlid: string;
  /** Null when the XML sets no code; the model has no code default. */
  readonly code: string | null;
  readonly name: TnTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: TnReportFoldability;
  readonly expressions: readonly TnReportExpression[];
}

export interface TnReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TnTranslatedText;
  readonly expressionLabel: string;
  /** account.report.column.figure_type default monetary (account_report.py:1051). */
  readonly figureType: string;
}

export interface TnTaxReport {
  readonly xmlid: string;
  readonly name: TnTranslatedText;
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
  readonly onlyTaxExigible: boolean;
  readonly useFiscalPeriods: boolean;
  readonly columns: readonly TnReportColumn[];
  readonly lines: readonly TnReportLine[];
}

export const TN_TAX_REPORT: TnTaxReport = rawReport as unknown as TnTaxReport;
