// Philippines BIR tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from the pinned Odoo 20 source
// addons/l10n_ph/data/account_tax_report_data.xml (1082 lines): two
// account.report records (2550Q and 2551Q), 5 account.report.column, 74
// account.report.line and 93 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:473-475, :662-666), so the
// first report is 10, its columns 20-30, its 49 lines 40-520, the second
// report 530, its columns 540-560 and its 25 lines 570-810.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for these reports: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded (no groupby is set). `hierarchyLevel`
// is the explicit XML value, which overrides _compute_hierarchy_level
// (account_report.py:468-473) on these lines.
import rawReport from './report-bundle.json';

export type PhReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface PhReportReferences {
  /** Tax tag names read by a tax_tags formula (leading '-' stripped). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface PhReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: aggregation, tax_tags, external or account_codes here. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range; the XML sets no other scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  /** _compute_auditable (account_report.py:768-771), XML overrides included. */
  readonly auditable: boolean;
  readonly references: PhReportReferences;
}

export interface PhReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: string;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly hideIfZero: boolean;
  readonly foldability: PhReportFoldability;
  readonly expressions: readonly PhReportExpression[];
}

export interface PhReportColumn {
  readonly xmlid: string;
  readonly name: string;
  readonly expressionLabel: string;
  /** Odoo default monetary; the XML sets nothing else. */
  readonly figureType: string;
  readonly sequence: number;
}

export interface PhTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  /** account.report.active_fallback default true; 2551Q sets false. */
  readonly activeFallback: boolean;
  readonly filterMultiCompany: string;
  readonly defaultOpeningDateFilter: string;
  readonly onlyTaxExigible: boolean;
  readonly columns: readonly PhReportColumn[];
  readonly lines: readonly PhReportLine[];
}

interface PhRawReportBundle {
  readonly reports: readonly PhTaxReport[];
}

const bundle = rawReport as unknown as PhRawReportBundle;

/** The two BIR reports: 2550Q (VAT) and 2551Q (percentage tax). */
export const PH_TAX_REPORTS: readonly PhTaxReport[] = bundle.reports;

/** Look a report up by its bare xmlid (`vat` or `percentage_tax`). */
export function phTaxReport(xmlid: string): PhTaxReport | undefined {
  return PH_TAX_REPORTS.find((report) => report.xmlid === xmlid);
}
