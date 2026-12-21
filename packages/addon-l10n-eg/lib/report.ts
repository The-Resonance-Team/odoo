// Egypt tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_eg/data/account_tax_report_data.xml: 2 account.report
// (VAT Return Report, Withholding Report), 4 account.report.column, 26
// account.report.line and 39 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface. generate/report.ts documents the sequence,
// hierarchy-level and foldability rules it reproduces.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, with leading '-' stripped
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:969-995); account_codes
// formulas name account code prefixes (none in this file).
import type { EgTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type EgReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface EgReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface EgReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: EgReportReferences;
}

export interface EgReportLine {
  readonly xmlid: string;
  /** Null when the XML gives the line no code (several total lines). */
  readonly code: string | null;
  readonly name: EgTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: EgReportFoldability;
  readonly expressions: readonly EgReportExpression[];
}

export interface EgReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: EgTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface EgTaxReport {
  readonly xmlid: string;
  readonly name: EgTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly EgReportColumn[];
  readonly lines: readonly EgReportLine[];
}

const reportBundle = rawReport as unknown as {
  readonly provenance: {
    readonly addon: string;
    readonly odooCommit: string;
    readonly source: string;
  };
  readonly counts: {
    readonly reports: number;
    readonly columns: number;
    readonly lines: number;
    readonly expressions: number;
  };
  readonly reports: readonly EgTaxReport[];
};

export const EG_REPORT_PROVENANCE = reportBundle.provenance;

export const EG_REPORT_COUNTS = reportBundle.counts;

/** VAT Return Report then Withholding Report, in XML document order. */
export const EG_TAX_REPORTS: readonly EgTaxReport[] = reportBundle.reports;
