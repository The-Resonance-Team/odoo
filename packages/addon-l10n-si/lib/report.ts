// Slovenian tax report structures (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_si/data/account_tax_report_data.xml (VAT Return, DDV-O),
// account_tax_report_ir_data.xml (Payable VAT, IR),
// account_tax_report_pd_data.xml (VAT RC, PD-O) and
// account_tax_report_pr_data.xml (Receivable VAT, PR) by generate/report.ts:
// 4 account.report, 4 account.report.column, 95 account.report.line and
// 95 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// Every file is <odoo auto_sequence="1">, so `sequence` reproduces Odoo's
// XML-loader counter (odoo/tools/convert.py:473-475, 628, 662-666) for records
// without an explicit sequence. `foldability` reproduces _compute_foldability
// (account_report.py:490-502) with no groupby set: children =>
// always_unfolded, else aggregation/external => never_unfolded, else
// always_unfolded. `references` records what each verbatim formula reads,
// following _get_tax_tags_domain (account_account_tag.py:87-95) for tax tag
// names and _get_aggregation_terms_details (account_report.py:969-992) for
// report line codes.
import rawBundle from './report-bundle.json';
import type { SiTranslatedText } from './bundle';

export type SiReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface SiReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface SiReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in this data. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: SiReportReferences;
}

export interface SiReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: SiTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: SiReportFoldability;
  readonly expressions: readonly SiReportExpression[];
}

export interface SiReportColumn {
  readonly xmlid: string;
  readonly name: SiTranslatedText;
  readonly expressionLabel: string;
  readonly sequence: number;
}

export interface SiTaxReport {
  readonly xmlid: string;
  readonly name: SiTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number;
  readonly columns: readonly SiReportColumn[];
  readonly lines: readonly SiReportLine[];
}

export interface SiReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagReferences: number;
  readonly aggregationReferences: number;
  readonly accountCodeReferences: number;
}

const bundle = rawBundle as unknown as {
  provenance: Record<string, unknown>;
  counts: SiReportCounts;
  reports: readonly SiTaxReport[];
};

export const SI_REPORT_PROVENANCE = bundle.provenance;
export const SI_REPORT_COUNTS: SiReportCounts = bundle.counts;
export const SI_TAX_REPORTS: readonly SiTaxReport[] = bundle.reports;

/** The report with the given Odoo xmlid, e.g. `tax_report` (DDV-O). */
export function siTaxReport(xmlid: string): SiTaxReport | undefined {
  return SI_TAX_REPORTS.find((report) => report.xmlid === xmlid);
}
