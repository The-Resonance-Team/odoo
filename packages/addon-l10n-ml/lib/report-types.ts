import type { MlTranslatedText } from './types';

/** Odoo report engines used by the Mali VAT report. */
export type MlReportEngine = 'aggregation' | 'tax_tags' | 'external';

/** `account.report.line.foldability` selection values. */
export type MlReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a verbatim formula reads, following the Odoo engine code. */
export interface MlReportReferences {
  /** Tax tag names read by a `tax_tags` formula. */
  readonly tags: readonly string[];
  /** Report line codes read by an `aggregation` formula. */
  readonly lineCodes: readonly string[];
}

/** Optional XML fields of an expression; the rest keep Odoo defaults. */
export interface MlReportExpressionOptions {
  readonly subformula?: string;
  /** Odoo default `strict_range` when the XML does not set it. */
  readonly dateScope?: string;
  readonly carryoverTarget?: string | null;
}

/**
 * One `account.report.expression` as written in the XML:
 * `[xmlid, label, engine, formula, options?]`.
 */
export type MlReportExpressionSpec = readonly [
  xmlid: string,
  label: string,
  engine: MlReportEngine,
  formula: string,
  options?: MlReportExpressionOptions,
];

/** One `account.report.line` and its nested `children_ids`, in XML order. */
export interface MlReportLineSpec {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MlTranslatedText;
  readonly expressions: readonly MlReportExpressionSpec[];
  readonly children?: readonly MlReportLineSpec[];
}

/** A built expression with Odoo's defaults applied and references resolved. */
export interface MlReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: MlReportEngine;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: MlReportReferences;
}

/** A built line with the computed tree and sequencing fields. */
export interface MlReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MlTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: MlReportFoldability;
  readonly expressions: readonly MlReportExpression[];
}

/** A built `account.report.column`. */
export interface MlReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MlTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/** The built structure of the Mali VAT report. */
export interface MlTaxReport {
  readonly xmlid: string;
  readonly name: MlTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly MlReportColumn[];
  readonly lines: readonly MlReportLine[];
}
