// Korea VAT report structures (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/report.ts from:
//   addons/l10n_kr/data/general_tax_report.xml    (2196 lines)
//   addons/l10n_kr/data/simplified_tax_report.xml (1895 lines)
// The records are account.report, account.report.column, account.report.line
// and account.report.expression only; the report engine that evaluates the
// formulas is not ported. Data lives in reports.json (generated deployment
// data, not linted source); this file is its typed surface.
//
// The XML sets no sequence on lines or columns: `sequence` reproduces Odoo's
// XML loader auto_sequence counter (odoo/tools/convert.py:628, :662-666), a
// single counter of 10, 20, ... per file shared by every record of a model
// having a sequence field, in document order. `foldability` reproduces
// _compute_foldability (account_report.py:490-502) with no groupby set:
// children => always_unfolded, else aggregation/external => never_unfolded,
// else always_unfolded.
import type { KrTranslatedText } from './bundle';
import type {
  KrAggregationTerm,
  KrDomainFilter,
  KrExternalFormula,
  KrTaxTagFormula,
} from './report-formula';
import rawReports from './reports.json';

export type KrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** One account.report.expression with its parsed formula references. */
export interface KrReportExpression {
  readonly xmlid: string;
  /** The line that owns the expression. */
  readonly lineXmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation, domain or external here. */
  readonly engine: string;
  /** Verbatim XML formula (char fields keep the XML text unchanged). */
  readonly formula: string;
  readonly subformula: string | null;
  /** Parsed leaves of a domain formula; empty for other engines. */
  readonly domain: readonly KrDomainFilter[];
  /** Terms of an aggregation formula; empty for other engines. */
  readonly aggregationTerms: readonly KrAggregationTerm[];
  /** Tag and sign of a tax_tags formula; null for other engines. */
  readonly taxTag: KrTaxTagFormula | null;
  /** Options of an external formula; null for other engines. */
  readonly external: KrExternalFormula | null;
}

export interface KrReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: KrTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: KrReportFoldability;
  readonly expressions: readonly KrReportExpression[];
}

export interface KrReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: KrTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default monetary when the XML does not set it. */
  readonly figureType: string;
}

export interface KrTaxReport {
  readonly xmlid: string;
  readonly name: KrTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly filterMultiCompany: string;
  readonly allowForeignVat: boolean;
  readonly defaultOpeningDateFilter: string;
  readonly onlyTaxExigible: boolean;
  /** account.report.active_fallback; null when the XML does not set it. */
  readonly activeFallback: boolean | null;
  readonly sequence: number;
  readonly columns: readonly KrReportColumn[];
  readonly lines: readonly KrReportLine[];
}

interface KrReportsData {
  readonly provenance: Record<string, unknown>;
  readonly reports: readonly KrTaxReport[];
}

const data = rawReports as unknown as KrReportsData;

export const KR_REPORT_PROVENANCE = data.provenance;
export const KR_TAX_REPORTS: readonly KrTaxReport[] = data.reports;

const reportByXmlid = (xmlid: string): KrTaxReport => {
  const report = KR_TAX_REPORTS.find((candidate) => candidate.xmlid === xmlid);
  if (!report) throw new Error(`missing KR report ${xmlid}`);
  return report;
};

/** VAT Report - General Taxpayer (Jan 2026 Rev.). */
export const KR_GENERAL_VAT_REPORT: KrTaxReport = reportByXmlid('l10n_kr_general_tp_vat');
/** VAT Report - Simplified Taxpayer (Jan 2026 Rev.). */
export const KR_SIMPLIFIED_VAT_REPORT: KrTaxReport = reportByXmlid('l10n_kr_simplified_tp_vat');

/** Flatten a report's expressions in document order. */
export function krReportExpressions(report: KrTaxReport): readonly KrReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}
