import type { TgTranslatedText } from './types';

/**
 * Input shapes for the TG tax report builder.
 *
 * A spec holds only the facts the Odoo 20 XML sets (account_tax_report_data.xml).
 * Computed values (sequence, hierarchy level for children, foldability and the
 * formula references) are derived by report.ts from these facts.
 */

export type TgReportEngine = 'tax_tags' | 'aggregation' | 'external';

export interface TgReportExpressionSpec {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: TgReportEngine;
  readonly formula: string;
  readonly subformula?: string;
  readonly dateScope?: string;
  readonly carryoverTarget?: string;
}

export interface TgReportLineSpec {
  readonly xmlid: string;
  readonly code: string;
  readonly name: TgTranslatedText;
  readonly parentXmlid?: string;
  /** XML hierarchy_level, when the XML sets it explicitly. */
  readonly hierarchyLevel?: number;
  readonly expressions: readonly TgReportExpressionSpec[];
}

export interface TgReportColumnSpec {
  readonly xmlid: string;
  readonly name: TgTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/** A translated text with both en_US and fr_FR (the XML sets name@fr). */
export const bilingual = (en_US: string, fr_FR: string): TgTranslatedText => ({
  en_US,
  fr_FR,
});

/** One report expression spec, keeping the XML's verbatim formula. */
export const expression = (
  xmlid: string,
  label: string,
  engine: TgReportEngine,
  formula: string,
  extra: Pick<TgReportExpressionSpec, 'subformula' | 'dateScope' | 'carryoverTarget'> = {},
): TgReportExpressionSpec => ({ xmlid, label, engine, formula, ...extra });
