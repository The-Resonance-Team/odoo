// Czech VAT Return structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_cz/data/tax_report.xml (925 lines): one account.report
// (l10n_cz_vat_declaration), 6 account.report.column, 66 account.report.line and
// 91 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence: the loader only assigns sequence numbers with
// auto_sequence="1" on the root (odoo/tools/convert.py:628,661-665), so every
// sequence is null and records order by id, i.e. document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502) for
// this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded. `hierarchyLevel` is the XML value when
// present, otherwise _compute_hierarchy_level (account_report.py:466-475):
// no parent => 1, parent level 0 => +3, else +2.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, only leading '-' stripped
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:969-992); account_codes
// formulas name account code prefixes (ACCOUNT_CODES_ENGINE_TERM_REGEX,
// account_report.py:28-33; none in this file). Text and external formulas are
// literal strings, so they record no references.
import type { CzTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type CzReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface CzReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface CzReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign, spacing and line breaks. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: CzReportReferences;
}

export interface CzReportLine {
  readonly xmlid: string;
  /** Empty for section lines without a code. */
  readonly code: string;
  readonly name: CzTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  /** Null: the XML does not enable auto_sequence. */
  readonly sequence: number | null;
  readonly foldability: CzReportFoldability;
  readonly expressions: readonly CzReportExpression[];
}

export interface CzReportColumn {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: CzTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface CzTaxReport {
  readonly xmlid: string;
  readonly name: CzTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number | null;
  readonly searchBar: boolean;
  readonly loadMoreLimit: number;
  readonly defaultOpeningDateFilter: string;
  readonly availabilityCondition: string | null;
  readonly filterHierarchy: string;
  readonly filterDateRange: boolean;
  readonly filterUnfoldAll: boolean;
  readonly filterGrowthComparison: boolean;
  readonly filterPeriodComparison: boolean;
  readonly filterJournals: boolean;
  readonly filterPartner: boolean;
  readonly filterShowDraft: boolean;
  readonly filterUnreconciled: boolean;
  readonly filterMultiCompany: string;
  readonly columns: readonly CzReportColumn[];
  readonly lines: readonly CzReportLine[];
}

export const CZ_TAX_REPORT: CzTaxReport = rawReport as unknown as CzTaxReport;
