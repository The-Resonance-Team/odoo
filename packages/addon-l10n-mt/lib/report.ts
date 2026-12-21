// Malta VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_mt/data/account_tax_report_data.xml (482 lines): one
// account.report (tax_report, a child of account.generic_tax_report), 2
// account.report.column, 33 account.report.line and 51
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML root sets auto_sequence="1": `sequence` reproduces Odoo's XML loader
// counter (10, 20, ... shared across every record of the document;
// odoo/tools/convert.py:628, :662-666), so the report is 10, columns 20-30,
// title lines from 40 and expressions interleaved with their lines.
// `hierarchyLevel` and `foldability` are the effective stored values, not
// database defaults; generate/report.ts documents the computes. `references`
// records what each verbatim formula reads, following the model code:
// tax_tags formulas name a tax tag, normalized only by the leading '-'
// (_get_tax_tags_domain, account_account_tag.py:91-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995). Text and
// external formulas are literal strings and record no references.
//
// Faithful quirk: the XML reuses the xmlid
// tax_report_line_I_5_tag_column1 for both subtotal expressions; both are
// kept, in document order.
import type { MtTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type MtReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MtReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in this report). */
  readonly accountCodes: readonly string[];
}

export interface MtReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range; the XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: MtReportReferences;
}

export interface MtReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: MtTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: MtReportFoldability;
  readonly expressions: readonly MtReportExpression[];
}

export interface MtReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MtTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface MtTaxReport {
  readonly xmlid: string;
  readonly name: MtTranslatedText;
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
  readonly columns: readonly MtReportColumn[];
  readonly lines: readonly MtReportLine[];
}

export const MT_TAX_REPORT: MtTaxReport = rawReport as unknown as MtTaxReport;
