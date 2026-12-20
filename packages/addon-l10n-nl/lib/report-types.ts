/**
 * Plain-value shapes of the Dutch VAT report structure
 * (data/account_tax_report_data.xml).
 *
 * The report is data, not an engine: no formula is evaluated here. The
 * `sequence`, `hierarchyLevel` and `foldability` fields are Odoo's computed
 * values for this XML, reproduced by generate/report.ts.
 */
import type { NlTranslatedText } from './types';

/** One account.report.column. */
export interface NlReportColumn {
  readonly xmlid: string;
  readonly name: NlTranslatedText;
  readonly expressionLabel: string;
  readonly sequence: number;
}

/** One account.report.expression. */
export interface NlReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  /** The formula verbatim, e.g. '-1a (omzet)' or 'NL_VAT_1a.base + NL_VAT_1b.base'. */
  readonly formula: string;
  /** Position in the line's expression_ids list (Odoo has no sequence there). */
  readonly order: number;
}

/** account.report.line.foldability selection. */
export type NlReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** One account.report.line with its nested lines and expressions. */
export interface NlReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: NlTranslatedText;
  /** Odoo's _compute_hierarchy_level value (account_report.py:468-475). */
  readonly hierarchyLevel: number;
  /** Odoo's auto_sequence value; 0 means the XML loader set none. */
  readonly sequence: number;
  /** Odoo's _compute_foldability value (account_report.py:495-502). */
  readonly foldability: NlReportFoldability;
  readonly expressions: readonly NlReportExpression[];
  readonly children: readonly NlReportLine[];
}

/** The whole Dutch VAT report. */
export interface NlTaxReport {
  readonly xmlid: string;
  readonly name: NlTranslatedText;
  readonly rootReportXmlid: string;
  readonly countryCode: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly integerRounding: string;
  readonly sequence: number;
  readonly columns: readonly NlReportColumn[];
  readonly lines: readonly NlReportLine[];
}

/** Pinned record counts of the report XML. */
export interface NlReportCounts {
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
}
