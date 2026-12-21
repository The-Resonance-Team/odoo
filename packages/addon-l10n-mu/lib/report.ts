// Mauritius VAT3 Report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_mu_account/data/tax_report-mu.xml: one account.report
// (mu_tax_report, a child of account.generic_tax_report), 3
// account.report.column, 37 account.report.line and 44
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML root sets auto_sequence="1": `sequence` reproduces Odoo's XML loader
// counter (10, 20, ... shared across every record of the document;
// odoo/tools/convert.py:628, :662-666), so the report is 10, columns 20-40,
// and lines and expressions interleaved by document order.
// `hierarchyLevel` and `foldability` are the effective stored values, not
// database defaults; generate/report.ts documents the computes. `references`
// records what each verbatim formula reads, following the model code:
// tax_tags formulas name a tax tag, normalized only by the leading '-'
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995). Text and
// external formulas are literal strings and record no references.
import type { MuTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type MuReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MuReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in this report). */
  readonly accountCodes: readonly string[];
}

export interface MuReportExpression {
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
  readonly references: MuReportReferences;
}

export interface MuReportLine {
  readonly xmlid: string;
  /** Null for the title/header lines (OUTPUT, INPUT, VAT ACCOUNT, ...). */
  readonly code: string | null;
  readonly name: MuTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: MuReportFoldability;
  readonly expressions: readonly MuReportExpression[];
}

export interface MuReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MuTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface MuTaxReport {
  readonly xmlid: string;
  readonly name: MuTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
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
  readonly columns: readonly MuReportColumn[];
  readonly lines: readonly MuReportLine[];
}

export const MU_TAX_REPORT: MuTaxReport = rawReport as unknown as MuTaxReport;
