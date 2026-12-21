// Mongolia VAT repayment report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_mn/data/vat_report.xml and i18n/mn.po by generate/report.ts.
// Data lives in tax-report.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// Sequence reproduces Odoo's XML-loader auto_sequence counter and
// hierarchyLevel/foldability the stored computes of account.report.line
// (see generate/report.ts for the exact source lines). Expressions are the
// rows the loader ends with: explicit XML records plus the ones the
// aggregation_formula shortcut creates.
import type { MnTranslatedText } from './bundle';
import rawReport from './tax-report.json';

export type MnReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MnReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface MnReportExpression {
  /** The XML record id, or null for an expression created by a shortcut. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim formula, including sign, spacing and parentheses. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  /** Whether the row comes from the XML or an aggregation_formula shortcut. */
  readonly origin: 'xml' | 'aggregation_formula';
  readonly references: MnReportReferences;
}

export interface MnReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: MnTranslatedText;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly hierarchyLevel: number;
  readonly foldability: MnReportFoldability;
  readonly groupby: string | null;
  /** The XML aggregation_formula shortcut, verbatim. */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly MnReportExpression[];
}

export interface MnReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MnTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface MnVatReport {
  readonly xmlid: string;
  readonly name: MnTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number;
  readonly filterMultiCompany: string | null;
  readonly columns: readonly MnReportColumn[];
  readonly lines: readonly MnReportLine[];
}

export const MN_VAT_REPORT: MnVatReport = rawReport as unknown as MnVatReport;

export const MN_VAT_REPORT_LINE_BY_CODE: ReadonlyMap<string, MnReportLine> = new Map(
  MN_VAT_REPORT.lines
    .filter((line) => line.code !== null)
    .map((line) => [line.code as string, line]),
);

/** Every tax tag name read by a report expression, sorted and unique. */
export const MN_VAT_REPORT_TAG_NAMES: readonly string[] = [
  ...new Set(
    MN_VAT_REPORT.lines.flatMap((line) => line.expressions.flatMap((e) => e.references.tags)),
  ),
].sort();
