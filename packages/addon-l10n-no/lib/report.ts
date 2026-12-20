// Norway tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @67611077d3ee),
// addons/l10n_no/data/account_tax_report_data.xml: one account.report
// (tax_report), 1 account.report.column, 48 account.report.line and 40
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface. Regenerate with generate/report.ts against the pinned commit.
//
// Sequence numbers are Odoo's XML-loader auto_sequence values
// (odoo/tools/convert.py:472-475, :661-665), not values set by the XML.
// Foldability reproduces _compute_foldability
// (addons/account/models/account_report.py:489-502): a line with children is
// always unfolded, a leaf with an aggregation/external expression is never
// unfolded, every other leaf is always unfolded. dateScope is the field
// default strict_range (account_report.py:694-705) because the XML sets none.
import type { NorwayTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type NorwayReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a verbatim formula reads, following the report engine's parsers. */
export interface NorwayReportReferences {
  /** Tax tag names read by a tax_tags formula (account_account_tag.py:87-95). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula (account_report.py:969-995). */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in this report). */
  readonly accountCodes: readonly string[];
}

export interface NorwayReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: NorwayReportReferences;
}

export interface NorwayReportLine {
  readonly xmlid: string;
  /** Null for the eight section lines that only group children. */
  readonly code: string | null;
  readonly name: NorwayTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: NorwayReportFoldability;
  readonly expressions: readonly NorwayReportExpression[];
}

export interface NorwayReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: NorwayTranslatedText;
  readonly expressionLabel: string;
  /** Odoo's default monetary when the XML sets none. */
  readonly figureType: string;
}

/** The l10n_no tax report as pure data: header, columns and flat lines (parents before children). */
export interface NorwayTaxReport {
  readonly xmlid: string;
  readonly name: NorwayTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly NorwayReportColumn[];
  readonly lines: readonly NorwayReportLine[];
}

export const NORWAY_TAX_REPORT: NorwayTaxReport = rawReport as unknown as NorwayTaxReport;
