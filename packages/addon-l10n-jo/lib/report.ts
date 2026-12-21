// Jordan GST Return tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_jo/data/account_tax_report_data.xml (678 lines): one
// account.report (tax_report_vat_return), 2 account.report.column, 41
// account.report.line and 58 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML root has no auto_sequence attribute, so Odoo's loader assigns no
// sequence: `sequence` is the explicit XML value or the Integer default 0.
// `foldability` is the explicit XML value when set, else Odoo's
// _compute_foldability (account_report.py:490-502) with no groupby:
// children => always_unfolded, any aggregation/external expression =>
// never_unfolded, else always_unfolded.
//
// `hierarchyLevel` is the stored value after _compute_hierarchy_level
// (account_report.py:468-476): an explicit XML value wins, a root line is 1
// and a child is parent + 3 when the parent is 0, else parent + 2.
//
// `references` records what each formula reads, following the model code:
// tax_tags formulas name one tax tag, optional leading '-' removed
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); no JO expression
// uses account_codes.
import type { JoTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type JoReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface JoReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in JO). */
  readonly accountCodes: readonly string[];
}

export interface JoReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** XML formula with runs of whitespace collapsed; Odoo stores it verbatim. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: JoReportReferences;
}

export interface JoReportLine {
  readonly xmlid: string;
  /** Null when the XML sets no code (section and total lines). */
  readonly code: string | null;
  readonly name: JoTranslatedText;
  /** Effective stored level after _compute_hierarchy_level. */
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: JoReportFoldability;
  readonly expressions: readonly JoReportExpression[];
}

export interface JoReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: JoTranslatedText;
  readonly expressionLabel: string;
  /** account.report.column.figure_type, default monetary. */
  readonly figureType: string;
}

export interface JoTaxReport {
  readonly xmlid: string;
  readonly name: JoTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly JoReportColumn[];
  readonly lines: readonly JoReportLine[];
}

interface JoProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly reportXml: string;
}

interface JoRawReport {
  readonly provenance: JoProvenance;
  readonly report: JoTaxReport;
}

const bundle = rawReport as unknown as JoRawReport;

export const JO_TAX_REPORT: JoTaxReport = bundle.report;
