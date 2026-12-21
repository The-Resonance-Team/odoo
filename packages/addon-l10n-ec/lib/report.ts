// Ecuador tax report structures (Reports 104, 103 and 105) generated from
// odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ec/data/account_tax_report_data.xml: 3 account.report, 3
// account.report.column, 385 account.report.line and 256
// account.report.expression records, every expression a tax_tags formula.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... per model, reset for each top-level
// record; odoo/tools/convert.py:472-475, :628, :661-666), so each report is 10,
// its column 20 and its lines 30, 40, ... in depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502):
// children => always_unfolded, else aggregation/external => never_unfolded,
// else always_unfolded (this data has no groupby).
//
// Each expression records its verbatim formula and the tax tag it reads:
// Odoo strips the leading '-' with formula.lstrip('-')
// (account_account_tag.py:87-95). No expression in this file uses
// aggregation, external or account_codes engines.
import rawReport from './report-bundle.json';
import type { EcTranslatedText } from './bundle';

export type EcReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface EcReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine; every expression in this file is tax_tags. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly taxTags: readonly string[];
}

export interface EcReportLine {
  readonly xmlid: string;
  /** Report code; empty string when the XML sets none. */
  readonly code: string;
  readonly name: EcTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: EcReportFoldability;
  readonly expressions: readonly EcReportExpression[];
}

export interface EcReportColumn {
  readonly xmlid: string;
  readonly name: EcTranslatedText;
  readonly expressionLabel: string;
  readonly sequence: number;
}

export interface EcTaxReport {
  readonly xmlid: string;
  readonly name: EcTranslatedText;
  /** Country xmlid, base.ec for all three reports. */
  readonly countryRef: string;
  /** Root report xmlid, account.generic_tax_report for all three. */
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly EcReportColumn[];
  /** Flat, depth-first; parentXmlid is the children_ids parent. */
  readonly lines: readonly EcReportLine[];
}

export interface EcReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagReferences: number;
}

interface EcRawReportBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly source: string;
  };
  readonly counts: EcReportCounts;
  readonly reports: readonly EcTaxReport[];
}

const bundle = rawReport as unknown as EcRawReportBundle;

export const EC_REPORT_COUNTS: EcReportCounts = bundle.counts;
export const EC_REPORT_PROVENANCE = bundle.provenance;
export const EC_TAX_REPORTS: readonly EcTaxReport[] = bundle.reports;

/** One report by its Odoo xmlid (tax_report_104, tax_report_103, tax_report_105). */
export function ecTaxReport(xmlid: string): EcTaxReport | undefined {
  return EC_TAX_REPORTS.find((report) => report.xmlid === xmlid);
}

/** Every distinct tax tag a report's expressions read, sorted. */
export function ecReportTaxTagNames(report: EcTaxReport): readonly string[] {
  return [
    ...new Set(report.lines.flatMap((line) => line.expressions.flatMap((e) => e.taxTags))),
  ].sort();
}

/** A line's direct children in document order. */
export function ecReportChildren(report: EcTaxReport, xmlid: string): readonly EcReportLine[] {
  return report.lines.filter((line) => line.parentXmlid === xmlid);
}
