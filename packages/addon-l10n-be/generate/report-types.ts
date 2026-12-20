// Shapes of the generated Belgium VAT Return report bundle.
import type { BeTranslatedText } from './values';

export type Foldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface ReportReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

export interface ReportExpression {
  /** null when a formula shortcut created it: it has no XML record. */
  readonly xmlid: string | null;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: ReportReferences;
}

export interface ReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: BeTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: Foldability;
  readonly expressions: readonly ReportExpression[];
}

export interface ReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BeTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface TaxReport {
  readonly xmlid: string;
  readonly name: BeTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly ReportColumn[];
  readonly lines: readonly ReportLine[];
}
