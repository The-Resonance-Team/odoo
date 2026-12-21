// Cyprus VAT tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_cy/data/account_tax_report_data.xml: one account.report
// (tax_report), 1 account.report.column and 13 account.report.line records
// holding 15 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:473, :662-666), so the report
// is 10, the column 20 and the lines 30-150 in depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for this report: no line has children or groupby, so aggregation/external
// expressions mean never_unfolded and everything else always_unfolded.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95);
// aggregation formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (none in this file).
import type { CyTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type CyReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface CyReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface CyReportExpression {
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
  /** Odoo default true; the XML sets false on the 5. balance expression. */
  readonly greenOnPositive: boolean;
  readonly references: CyReportReferences;
}

export interface CyReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: CyTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: CyReportFoldability;
  readonly expressions: readonly CyReportExpression[];
}

export interface CyReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: CyTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default monetary: the XML sets no figure type. */
  readonly figureType: string;
}

export interface CyTaxReport {
  readonly xmlid: string;
  readonly name: CyTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly CyReportColumn[];
  readonly lines: readonly CyReportLine[];
}

export interface CyReportCounts {
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagsExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
  readonly textExpressions: number;
  readonly distinctTaxTagReferences: number;
}

interface RawReportBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: CyReportCounts;
  readonly report: CyTaxReport;
}

const bundle = rawReport as unknown as RawReportBundle;

export const CY_REPORT_PROVENANCE = bundle.provenance;
export const CY_REPORT_COUNTS = bundle.counts;
export const CY_TAX_REPORT: CyTaxReport = bundle.report;
