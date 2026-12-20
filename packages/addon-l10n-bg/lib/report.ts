// Bulgarian tax report structure, typed surface.
//
// Provenance: generated once from odoo-old (Odoo 20) by generate/report.ts and
// committed as lib/report-bundle.json (generated deployment data, not linted
// source), from addons/l10n_bg/data/tax_report.xml: one account.report, one
// account.report.column, 40 account.report.line records in a tree, and 32
// declared account.report.expression records. Five lines also carry an
// aggregation_formula shortcut, recorded on the line and not expanded: the
// Odoo inverse normally creates a 'balance' aggregation expression for it
// (account_report.py:583-643); whether it does when the line already has
// expressions (BG_TR_19) is not modeled.
//
// `sequence` reproduces Odoo's XML-loader auto_sequence counter
// (convert.py:663-666: increment then assign, shared across records whose
// model has a sequence field), so the report is 10, the column 20 and the
// lines 30-420 in depth-first document order. `hierarchyLevel` is
// _compute_hierarchy_level with the XML's explicit values applied
// (report-rules.ts).
import type { BgTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export interface BgReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface BgReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation, account_codes or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign, spacing and parentheses. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly figureType: string | null;
  readonly carryoverTarget: string | null;
  readonly references: BgReportReferences;
}

export interface BgReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: BgTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  /** The aggregation_formula shortcut, kept verbatim; not an expression row. */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly BgReportExpression[];
}

export interface BgReportColumn {
  readonly xmlid: string;
  readonly name: BgTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
  readonly sequence: number;
}

export interface BgTaxReport {
  readonly xmlid: string;
  readonly name: BgTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly BgReportColumn[];
  readonly lines: readonly BgReportLine[];
}

export const BG_TAX_REPORT: BgTaxReport = rawReport as unknown as BgTaxReport;

/** Report line codes, the namespace aggregation formulas read. */
export function bgReportLineCodes(): ReadonlySet<string> {
  return new Set(
    BG_TAX_REPORT.lines.map((line) => line.code).filter((code): code is string => code !== null),
  );
}

/** Every expression of the report, lines flattened in document order. */
export function bgReportExpressions(): readonly BgReportExpression[] {
  return BG_TAX_REPORT.lines.flatMap((line) => line.expressions);
}

/** Distinct tax tag names read by the report's tax_tags formulas, sorted. */
export function bgReportTagNames(): readonly string[] {
  const names = new Set<string>();
  for (const expression of bgReportExpressions()) {
    for (const tag of expression.references.tags) names.add(tag);
  }
  return [...names].sort();
}
