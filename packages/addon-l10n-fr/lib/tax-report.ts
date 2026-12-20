/**
 * France tax report structure (generated once; never reads odoo-old at runtime).
 *
 * Provenance: addons/l10n_fr_account/data/tax_report_data.xml at Odoo 20
 * commit 67611077d3ee, emitted by generate/tax-report.ts. Data lives in
 * tax-report-bundle.json; this file is its typed surface.
 *
 * The XML sets no sequence: `sequence` reproduces Odoo's XML-loader
 * auto_sequence counter (10, 20, ... shared across records of a model having a
 * sequence field; odoo/tools/convert.py:473). `hierarchyLevel` and
 * `foldability` reproduce their compute methods (account_report.py:468-502).
 * `references` records what each verbatim formula reads: a tax tag for
 * tax_tags, line codes for aggregation, and account code tokens for
 * account_codes (none in this report). Expressions created by the
 * `aggregation_formula` inverse have `xmlid` null and origin
 * `aggregation_formula` (account_report.py:581-649).
 */
import rawReport from './tax-report-bundle.json';

export interface FrReportText {
  readonly en_US?: string;
  readonly fr_FR?: string;
}

export interface FrReportReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

export interface FrReportExpression {
  /** Odoo xmlid; null for an expression created by a formula shortcut. */
  readonly xmlid: string | null;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly origin: 'xml' | 'aggregation_formula';
  readonly references: FrReportReferences;
}

export type FrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface FrReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: FrReportText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: FrReportFoldability;
  readonly expressions: readonly FrReportExpression[];
}

export interface FrReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: FrReportText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface FrTaxReport {
  readonly xmlid: string;
  readonly name: FrReportText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly integerRounding: string | null;
  readonly searchBar: boolean;
  readonly loadMoreLimit: number;
  readonly defaultOpeningDateFilter: string;
  readonly filterMultiCompany: string;
  readonly filterDateRange: boolean;
  readonly filterShowDraft: boolean;
  readonly filterUnreconciled: boolean;
  readonly filterUnfoldAll: boolean;
  readonly filterPeriodComparison: boolean;
  readonly filterGrowthComparison: boolean;
  readonly filterJournals: boolean;
  readonly filterPartner: boolean;
  readonly columns: readonly FrReportColumn[];
  readonly lines: readonly FrReportLine[];
}

export interface FrTaxReportBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly source: string;
  };
  readonly counts: {
    readonly reports: number;
    readonly columns: number;
    readonly lines: number;
    readonly xmlExpressions: number;
    readonly aggregationFormulaShortcuts: number;
    readonly expressions: number;
    readonly taxTagsReferences: number;
    readonly aggregationLineReferences: number;
  };
  readonly report: FrTaxReport;
}

const bundle = rawReport as unknown as FrTaxReportBundle;

export const FR_TAX_REPORT_BUNDLE: FrTaxReportBundle = bundle;
export const FR_TAX_REPORT: FrTaxReport = bundle.report;
