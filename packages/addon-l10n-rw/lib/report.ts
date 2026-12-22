// Rwanda tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_rw/data/account_tax_report_data.xml (245 lines): one
// account.report (tax_report), 2 account.report.column, 19 account.report.line
// and 21 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface. Regenerate with generate/report.ts against the pinned commit.
//
// The XML sets no sequence: sequence reproduces Odoo's XML loader
// auto_sequence counter (odoo/tools/convert.py:628, :661-666; shared across
// the records of a model having a sequence field), so the report is 10,
// columns 20-30 and lines 40-220 in document order; expressions have no
// sequence field. hierarchyLevel keeps the two explicit XML zeros (lines 90
// and 95) and _compute_hierarchy_level's 1 for the other parentless lines
// (account_report.py:468-475). foldability reproduces _compute_foldability
// (account_report.py:489-502). references records what each verbatim formula
// reads: tax_tags formulas name a tag (account_account_tag.py:87-95),
// aggregation formulas name line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); no RW formula
// uses the account_codes engine.
import type { RwTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type RwReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface RwReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in RW). */
  readonly accountCodes: readonly string[];
}

export interface RwReportExpression {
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
  readonly references: RwReportReferences;
}

export interface RwReportLine {
  readonly xmlid: string;
  /** Empty for the two XML lines (90 and 95) that set no code. */
  readonly code: string;
  readonly name: RwTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: RwReportFoldability;
  readonly expressions: readonly RwReportExpression[];
}

export interface RwReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: RwTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/** The account.report header, its columns and its lines. */
export interface RwTaxReport {
  readonly xmlid: string;
  readonly name: RwTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly RwReportColumn[];
  readonly lines: readonly RwReportLine[];
}

export interface RwReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
}

interface RwRawReport {
  readonly counts: RwReportCounts;
  readonly report: RwTaxReport;
}

const bundle = rawReport as unknown as RwRawReport;

export const RW_TAX_REPORT: RwTaxReport = bundle.report;
export const RW_REPORT_COUNTS: RwReportCounts = bundle.counts;
