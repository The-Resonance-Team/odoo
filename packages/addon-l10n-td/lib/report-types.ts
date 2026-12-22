import type { TdTranslatedText } from './types';

/** Odoo engines used by the Chad VAT report (account.report.expression). */
export type TdReportEngine = 'aggregation' | 'tax_tags';

/** One account.report.expression record. */
export interface TdReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: TdReportEngine;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
}

/** One account.report.line record with its own expressions. */
export interface TdReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TdTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly expressions: readonly TdReportExpression[];
}

/** One account.report.column record. */
export interface TdReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: TdTranslatedText;
  readonly expressionLabel: string;
}

/** The single account.report record of the Chad localization. */
export interface TdTaxReport {
  readonly xmlid: string;
  readonly name: TdTranslatedText;
  readonly rootReportRef: string;
  readonly countryRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly TdReportColumn[];
  readonly lines: readonly TdReportLine[];
}
