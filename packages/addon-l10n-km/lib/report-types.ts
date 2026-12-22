import type { KmTranslatedText } from './types';

/**
 * Types of the Comoros VAT report records
 * (odoo-old/addons/l10n_km/data/account_tax_report_data.xml). Unset XML fields
 * hold their ORM default, documented on each property.
 */

export type KmReportEngine = 'tax_tags' | 'aggregation' | 'external';
export type KmReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';
export type KmReportDateScope = 'strict_range' | 'previous_return_period';

/** One `account.report.expression` record. */
export interface KmReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: KmReportEngine;
  /** Verbatim XML formula, sign and spacing kept. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Default strict_range (account_report.py:690-699). */
  readonly dateScope: KmReportDateScope;
  readonly carryoverTarget: string | null;
}

/** One `account.report.line` record. */
export interface KmReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: KmTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  /** Null when the XML assigns none: the root has no auto_sequence. */
  readonly sequence: number | null;
  readonly foldability: KmReportFoldability;
  readonly expressions: readonly KmReportExpression[];
}

/** One `account.report.column` record. */
export interface KmReportColumn {
  readonly xmlid: string;
  readonly name: KmTranslatedText;
  readonly expressionLabel: string;
  /** Default monetary (account_report.py:1048-1055). */
  readonly figureType: 'monetary';
  readonly sequence: number | null;
}

/** The `account.report` record with its columns and lines. */
export interface KmTaxReport {
  readonly xmlid: string;
  readonly name: KmTranslatedText;
  readonly rootReportRef: string;
  readonly countryRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: 'country';
  readonly sequence: number | null;
  readonly columns: readonly KmReportColumn[];
  readonly lines: readonly KmReportLine[];
}

/** One `line_code.expression_label` term of an aggregation formula. */
export interface KmAggregationTerm {
  readonly lineCode: string;
  readonly expressionLabel: string;
}
