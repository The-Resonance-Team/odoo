import type { TranslatedText } from './text';

/** Engines used by the Senegal tax report. */
export type SnReportEngine = 'aggregation' | 'external' | 'tax_tags';

/** `account.report.line.foldability` values. */
export type SnReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a verbatim formula reads. */
export interface SnReportReferences {
  /** Tax tag names read by a tax_tags formula. */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

/** One `account.report.expression` row. */
export interface SnReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: SnReportEngine;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default `strict_range` unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: SnReportReferences;
}

/** One `account.report.line` row of the source XML, before derived fields. */
export interface SnRawReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TranslatedText;
  readonly parentXmlid: string | null;
  readonly expressions: readonly SnReportExpression[];
}

/** One `account.report.line` row with the fields Odoo computes at load. */
export interface SnReportLine extends SnRawReportLine {
  /** `_compute_hierarchy_level` (account_report.py:468-475), not plain depth. */
  readonly hierarchyLevel: number;
  /** Odoo `sequence`; 0 here because the XML sets none and the root has no auto_sequence. */
  readonly sequence: number;
  /** `_compute_foldability` (account_report.py:490-502) for this line. */
  readonly foldability: SnReportFoldability;
}

/** One `account.report.column` row. */
export interface SnReportColumn {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly expressionLabel: string;
  readonly sequence: number;
}

/** The Senegal VAT report structure. */
export interface SnTaxReport {
  readonly xmlid: string;
  readonly name: TranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly SnReportColumn[];
  readonly lines: readonly SnReportLine[];
}
