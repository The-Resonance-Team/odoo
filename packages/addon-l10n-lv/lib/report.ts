// Latvia PVN VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_lv/data/account_tax_report_data.xml (740 lines): one
// account.report, 2 account.report.column, 39 account.report.line and 78
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML root has no auto_sequence attribute, so Odoo's XML loader assigns
// no sequence (odoo/tools/convert.py:628, :662-666): every sequence is the
// Integer default 0. hierarchyLevel and foldability reproduce the stored
// computes _compute_hierarchy_level and _compute_foldability
// (account_report.py:468-475, :489-502). references records what each
// verbatim formula reads, following the model code: tax_tags formulas name a
// tax tag, optional leading '-' and whitespace normalized
// (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation formulas
// are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:969-992); account_codes
// formulas name account code prefixes (none in this file). Text and external
// formulas are literal strings, so they record no references.
import type { LvTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export interface LvReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface LvReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation, external or text. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range: the XML sets no date_scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: LvReportReferences;
}

export interface LvReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: LvTranslatedText;
  /** 1 for a root line, +2 per nesting level below a level-1 parent. */
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: string;
  readonly expressions: readonly LvReportExpression[];
}

export interface LvReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LvTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface LvTaxReport {
  readonly xmlid: string;
  readonly name: LvTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly LvReportColumn[];
  readonly lines: readonly LvReportLine[];
}

export const LV_TAX_REPORT: LvTaxReport = rawReport as unknown as LvTaxReport;
