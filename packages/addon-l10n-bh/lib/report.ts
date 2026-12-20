// Bahrain VAT report structures (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_bh/data/tax_report_full.xml (account.report
// l10n_bh_tax_report_full: 3 columns, 20 lines, 40 expressions) and
// addons/l10n_bh/data/tax_report_simplified.xml (account.report
// l10n_bh_tax_report_simplified: 2 columns, 20 lines, 28 expressions). Data
// lives in report-bundle.json (generated deployment data, not linted source);
// this file is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared by the records of a model having a
// sequence field; odoo/tools/convert.py:472-475, :628, :661-665), so each file
// starts its report at 10, its columns next and its lines in depth-first
// document order. `hierarchyLevel` reproduces _compute_hierarchy_level
// (account_report.py:468-475): an explicit XML value wins (readonly=False),
// top-level lines are 1, a child of a level-0 line is 3 and other children add
// 2. `foldability` reproduces _compute_foldability (account_report.py:490-502):
// an explicit XML value wins, else children => always_unfolded, else an
// aggregation/external expression => never_unfolded, else always_unfolded (no
// groupby is set). `figureType` is the column default 'monetary'
// (account_report.py:1051).
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name `formula.lstrip('-')` (account_account_tag.py:
// 87-95); aggregation formulas are split on operators after removing spaces and
// parentheses, numeric terms are skipped and each `code.total` term names its
// line code (_get_aggregation_terms_details, account_report.py:972-995);
// account_codes formulas name account code prefixes (none in this file).
import type { BhTranslatedText } from './bundle';
import { BhDataError } from './errors';
import rawReport from './report-bundle.json';

/** The two VAT returns of l10n_bh. */
export type BhReportKind = 'full' | 'simplified';

/** Odoo's foldability value for a report line. */
export type BhReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a formula reads, resolved from the verbatim formula. */
export interface BhReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** One `account.report.expression` row. */
export interface BhReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in these reports. */
  readonly engine: string;
  /** Verbatim XML text of the formula, including its whitespace. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: BhReportReferences;
}

/** One `account.report.line` row. */
export interface BhReportLine {
  readonly xmlid: string;
  /** Null for the header lines the XML leaves without a code. */
  readonly code: string | null;
  readonly name: BhTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: BhReportFoldability;
  readonly expressions: readonly BhReportExpression[];
}

/** One `account.report.column` row. */
export interface BhReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BhTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

/** One VAT return: header plus the flat line tree (parent before children). */
export interface BhTaxReport {
  readonly kind: BhReportKind;
  readonly xmlid: string;
  readonly name: BhTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly BhReportColumn[];
  readonly lines: readonly BhReportLine[];
}

interface BhRawReportBundle {
  readonly provenance: Readonly<Record<string, unknown>>;
  readonly reports: readonly BhTaxReport[];
}

const bundle = rawReport as unknown as BhRawReportBundle;

/** Source addon files and pinned commit the report data came from. */
export const BH_REPORT_PROVENANCE = bundle.provenance;

/** Both VAT returns in source order (full, then simplified). */
export const BH_TAX_REPORTS: readonly BhTaxReport[] = bundle.reports;

/** One VAT return by kind; throws when the bundle does not carry it. */
export function bhTaxReport(kind: BhReportKind): BhTaxReport {
  const report = BH_TAX_REPORTS.find((candidate) => candidate.kind === kind);
  if (!report) {
    throw new BhDataError('unknown_report', `unknown_report: ${kind}`);
  }
  return report;
}

/** Every expression of a report in document order. */
export function bhReportExpressions(report: BhTaxReport): readonly BhReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}

/** Every distinct tax tag name a report's tax_tags formulas read, in first-use order. */
export function bhReportTagNames(report: BhTaxReport): readonly string[] {
  const names: string[] = [];
  for (const expression of bhReportExpressions(report)) {
    for (const tag of expression.references.tags) {
      if (!names.includes(tag)) names.push(tag);
    }
  }
  return names;
}

/** Every distinct line code a report's aggregation formulas read, in first-use order. */
export function bhReportAggregationTargets(report: BhTaxReport): readonly string[] {
  const codes: string[] = [];
  for (const expression of bhReportExpressions(report)) {
    for (const code of expression.references.lineCodes) {
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}

/**
 * Aggregation targets that no line of the report defines. Odoo resolves them
 * by line code inside the report; an empty list means every formula target
 * exists. A line without a code cannot be a target.
 */
export function bhReportUnresolvedLineCodes(report: BhTaxReport): readonly string[] {
  const defined = new Set(report.lines.flatMap((line) => (line.code === null ? [] : [line.code])));
  return bhReportAggregationTargets(report).filter((code) => !defined.has(code));
}
