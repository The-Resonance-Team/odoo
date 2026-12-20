// Austrian U1/U30 tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_at/data/account_tax_report_data.xml (839 lines): one
// account.report (tax_report), 2 account.report.column, 63 account.report.line
// and 72 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence on most records: `sequence` reproduces Odoo's XML
// loader auto_sequence counter (odoo/tools/convert.py:628,662-666), so the
// report is 10, columns 20-30 and lines 40-660, except the four explicit
// values (5 and the three ZM child lines 10/20/30). `hierarchyLevel`
// reproduces _compute_hierarchy_level (account_report.py:469-477): explicit
// XML values win, root lines are 1, a child of a level-0 line is 3 and other
// children add 2. `foldability` is _compute_foldability's result on the
// complete data (account_report.py:489-502); its declared dependency is
// create_date, so the value stored during an XML load is unknown.
//
// `references` records what each verbatim formula reads: tax_tags formulas
// name the tag Odoo creates from them (whitespace-normalized, leading '-'
// dropped; account_report.py:807-824,1009-1018), aggregation formulas are
// sums of line_code.expression_label terms, and no account_codes expression
// exists in this report.
import type { AtTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type AtReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface AtReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface AtReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range; the XML sets no date scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: AtReportReferences;
}

export interface AtReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: AtTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: AtReportFoldability;
  /** The non-stored aggregation_formula shortcut when the XML sets one. */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly AtReportExpression[];
}

export interface AtReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: AtTranslatedText;
  readonly expressionLabel: string;
}

export interface AtTaxReport {
  readonly xmlid: string;
  readonly name: AtTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly AtReportColumn[];
  readonly lines: readonly AtReportLine[];
}

export interface AtReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagsExpressions: number;
  readonly aggregationExpressions: number;
  readonly referencedLineCodes: number;
  readonly taxTagNames: number;
}

const raw = rawReport as unknown as { counts: AtReportCounts; report: AtTaxReport };

export const AT_REPORT_COUNTS: AtReportCounts = raw.counts;
export const AT_TAX_REPORT: AtTaxReport = raw.report;
