// Bolivia Form 200 v.5 tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_bo/data/account_tax_report_data.xml (1452 lines): one
// account.report (tax_report), 2 account.report.column, 83
// account.report.line and 144 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:628, :662-664), so the report
// is 10, columns 20-30 and lines 40-860 in depth-first document order.
// `foldability` reproduces _compute_foldability (account_report.py:490-502)
// for this report: children => always_unfolded, else aggregation/external =>
// never_unfolded, else always_unfolded. `hierarchyLevel` is the XML value when
// set (only the root line sets 0); the displayed level is the Odoo compute
// reproduced by computeBoReportLineLevel (account_report.py:468-475).
//
// `references` records what each verbatim formula reads, following the model
// code: tax_tags formulas name a tax tag, optional leading '-' and whitespace
// normalized (_get_tax_tags_domain, account_account_tag.py:87-95); aggregation
// formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995); account_codes
// formulas name account code prefixes (ACCOUNT_CODES_ENGINE_TERM_REGEX,
// account_report.py:30-35; none in this file).
import type { BoTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type BoReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface BoReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface BoReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /**
   * _compute_auditable is true for the engines in this report (account_report.py
   * :768-773, :804-805) and the field is readonly=False, so the XML's explicit
   * False wins; the 70 XML values are all False.
   */
  readonly auditable: boolean;
  readonly references: BoReportReferences;
}

export interface BoReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: BoTranslatedText;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  /** XML value, or null when the XML does not set it. */
  readonly hierarchyLevel: number | null;
  readonly foldability: BoReportFoldability;
  readonly expressions: readonly BoReportExpression[];
}

export interface BoReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BoTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface BoTaxReport {
  readonly xmlid: string;
  readonly name: BoTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly availabilityCondition: string | null;
  readonly allowForeignVat: boolean | null;
  readonly sequence: number;
  readonly columns: readonly BoReportColumn[];
  readonly lines: readonly BoReportLine[];
}

export interface BoReportCounts {
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagsExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
  readonly otherEngineExpressions: number;
  readonly auditableFalse: number;
  readonly subformulas: number;
  readonly linesWithChildren: number;
  readonly rootLines: number;
  readonly linesWithExpressions: number;
  readonly referencedTags: number;
  readonly referencedLineCodes: number;
}

export interface BoReportProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly source: string;
}

interface BoRawReportBundle {
  readonly provenance: BoReportProvenance;
  readonly counts: BoReportCounts;
  readonly report: BoTaxReport;
}

const bundle = rawReport as unknown as BoRawReportBundle;

export const BO_REPORT_PROVENANCE: BoReportProvenance = bundle.provenance;
export const BO_REPORT_COUNTS: BoReportCounts = bundle.counts;
export const BO_TAX_REPORT: BoTaxReport = bundle.report;

/**
 * _compute_hierarchy_level (account_report.py:468-475): a root line is 1; a
 * child adds 3 to a level-0 parent and 2 to any other parent. The BO root line
 * explicitly carries 0 in the XML, so its children start at 3.
 */
export function computeBoReportLineLevel(parentLevel: number | null): number {
  if (parentLevel === null) return 1;
  return parentLevel + (parentLevel === 0 ? 3 : 2);
}
