// Shared types and small helpers of the GQ VAT report structure.
// Provenance and the sequence/foldability derivation live in report.ts; the
// line tree itself lives in report-lines.ts.
import type { GqTranslatedText } from './bundle';

export type GqReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface GqReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula, in first-seen order. */
  readonly lineCodes: readonly string[];
}

export interface GqReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range; the XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: GqReportReferences;
}

export interface GqReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: GqTranslatedText;
  /** Effective stored level (XML value, else the parent compute). */
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: GqReportFoldability;
  readonly expressions: readonly GqReportExpression[];
}

export interface GqReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: GqTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface GqTaxReport {
  readonly xmlid: string;
  readonly name: GqTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly GqReportColumn[];
  readonly lines: readonly GqReportLine[];
}

export const text = (en_US: string, es_ES?: string): GqTranslatedText =>
  es_ES === undefined ? { en_US } : { en_US, es_ES };

export function lineCodesOf(formula: string): string[] {
  const codes: string[] = [];
  for (const match of formula.matchAll(/([A-Za-z0-9_]+)\.[A-Za-z0-9_]+/g)) {
    const code = match[1] as string;
    if (!codes.includes(code)) codes.push(code);
  }
  return codes;
}

export const taxTag = (xmlid: string, label: string, formula: string): GqReportExpression => ({
  xmlid,
  label,
  engine: 'tax_tags',
  formula,
  subformula: null,
  dateScope: 'strict_range',
  carryoverTarget: null,
  references: { tags: [formula.trim().replace(/^-\s*/, '')], lineCodes: [] },
});

export const aggregation = (
  xmlid: string,
  label: string,
  formula: string,
  subformula: string | null = null,
): GqReportExpression => ({
  xmlid,
  label,
  engine: 'aggregation',
  formula,
  subformula,
  dateScope: 'strict_range',
  carryoverTarget: null,
  references: { tags: [], lineCodes: lineCodesOf(formula) },
});

export const column = (
  xmlid: string,
  sequence: number,
  name: GqTranslatedText,
  expressionLabel: string,
): GqReportColumn => ({ xmlid, sequence, name, expressionLabel, figureType: 'monetary' });

/** A report line as the XML nests it; sequence and level are derived in report.ts. */
export interface GqReportLineNode {
  readonly xmlid: string;
  readonly code: string;
  readonly name: GqTranslatedText;
  /** hierarchy_level written by the XML, when it writes one. */
  readonly xmlHierarchyLevel?: number;
  readonly expressions: readonly GqReportExpression[];
  readonly children?: readonly GqReportLineNode[];
}
