// United Arab Emirates VAT201 report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ae/data/account_tax_report_data.xml (403 lines): one
// account.report (tax_report), 3 account.report.column, 24 account.report.line
// and 45 account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:628, :662-666), so the report
// is 10, columns 20-40 and lines 50-280 in depth-first document order.
// `foldability` reproduces _compute_foldability
// (addons/account/models/account_report.py:490-502) for this report:
// children => always_unfolded, else aggregation/external => never_unfolded,
// else always_unfolded. `hierarchyLevel` reproduces
// _compute_hierarchy_level (account_report.py:468-475): the three root lines
// set 0 in the XML, their children are 3 and grandchildren 5.
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, leading '-' stripped
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms, split on operators with plain
// numbers skipped (_get_aggregation_terms_details, account_report.py:972-995).
// External formulas ('sum') are literal strings with an editable subformula,
// so they record no references.
//
// Names are English only: the i18n/ar.po translations are not parsed.
import rawReport from './report-bundle.json';

export type AeReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface AeReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

export interface AeReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: AeReportReferences;
}

export interface AeReportLine {
  readonly xmlid: string;
  /** Null for the grouping lines the XML does not code. */
  readonly code: string | null;
  readonly name: string;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: AeReportFoldability;
  readonly expressions: readonly AeReportExpression[];
}

export interface AeReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
}

/**
 * The VAT201 report header. Fields the XML does not set keep their Odoo
 * defaults (search bar, filters, load-more limit, ...); the ORM defaults are
 * not modelled here.
 */
export interface AeTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly AeReportColumn[];
  readonly lines: readonly AeReportLine[];
}

export const AE_TAX_REPORT: AeTaxReport = (rawReport as { report: AeTaxReport }).report;
