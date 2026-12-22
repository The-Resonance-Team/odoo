// Guinea-Bissau VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_gw/data/account_tax_report_data.xml (one account.report,
// 2 account.report.column, 14 account.report.line and 21
// account.report.expression records) by generate/report.ts. Data lives in
// report.json (generated deployment data, not linted source); this file is its
// typed surface.
//
// The XML root is <odoo> with no auto_sequence attribute, so Odoo's XML loader
// assigns no sequence and every record keeps the model default 0
// (odoo/tools/convert.py:_tag_record, :472-475, next_sequence :661-666).
// hierarchyLevel is _compute_hierarchy_level (account_report.py:468-475): an
// explicit XML value wins, a child is parent+3 under a level-0 parent (+2
// otherwise) and a root is 1. foldability is _compute_foldability
// (account_report.py:490-502) without groupby: a line with children is
// always_unfolded, else an aggregation/external expression makes it
// never_unfolded, else always_unfolded.
//
// references records what each verbatim formula reads, following the model
// code: tax_tags formulas name one tax tag, leading '-' normalized
// (account_account_tag.py:_get_tax_tags_domain, :87-95); aggregation formulas
// are the line codes of _get_aggregation_terms_details (account_report.py:
// 972-995), split on + - * / after removing whitespace and parentheses.
import { gwTaxTagNames, type GwChartBundle, type GwTranslatedText } from './bundle';
import rawReport from './report.json';

export type GwReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What one report formula reads. */
export interface GwReportReferences {
  /** Tax tag names read by a tax_tags formula. */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

export interface GwReportExpression {
  readonly xmlid: string;
  /** 'base' or 'tax' in this report. */
  readonly label: string;
  /** Odoo engine: aggregation or tax_tags in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: GwReportReferences;
}

export interface GwReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: GwTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: GwReportFoldability;
  readonly expressions: readonly GwReportExpression[];
}

export interface GwReportColumn {
  readonly xmlid: string;
  readonly name: GwTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default monetary unless the XML sets another type. */
  readonly figureType: string;
  readonly sequence: number;
}

export interface GwReportHeader {
  readonly xmlid: string;
  readonly name: GwTranslatedText;
  /** Odoo xmlid of the root report the VAT report extends. */
  readonly rootReportRef: string;
  /** Odoo xmlid of the country (base.gw). */
  readonly countryRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
}

export interface GwTaxReport {
  readonly provenance: { readonly odoo: string; readonly source: string };
  readonly report: GwReportHeader;
  readonly columns: readonly GwReportColumn[];
  readonly lines: readonly GwReportLine[];
}

export const GW_TAX_REPORT: GwTaxReport = rawReport as unknown as GwTaxReport;

const distinct = (values: readonly string[]): readonly string[] => [...new Set(values)];

/**
 * Tax tag names read by the report's tax_tags formulas, in first appearance
 * order. Odoo matches them by name and country at evaluation time
 * (account_account_tag.py:_get_tax_tags, :76-85).
 */
export function gwReportTaxTags(report: GwTaxReport = GW_TAX_REPORT): readonly string[] {
  return distinct(
    report.lines.flatMap((line) =>
      line.expressions.flatMap((expression) => expression.references.tags),
    ),
  );
}

/**
 * Report line codes read by the report's aggregation formulas, in first
 * appearance order. Odoo resolves each term against a loaded report line
 * (account_report.py:_get_aggregation_terms_details, :972-995).
 */
export function gwReportLineCodes(report: GwTaxReport = GW_TAX_REPORT): readonly string[] {
  return distinct(
    report.lines.flatMap((line) =>
      line.expressions.flatMap((expression) => expression.references.lineCodes),
    ),
  );
}

/**
 * Tags the report reads that no repartition line of `chart` produces. Odoo
 * searches tags by name and country, so a missing tag matches no move line
 * instead of raising (account_account_tag.py:_get_tax_tags_domain, :87-95).
 * For both shipped charts this is exactly import_base and import_tax: the
 * import tax has no tag in its CSV rows.
 */
export function gwReportUnresolvedTags(
  chart: GwChartBundle,
  report: GwTaxReport = GW_TAX_REPORT,
): readonly string[] {
  const known = new Set(gwTaxTagNames(chart));
  return gwReportTaxTags(report).filter((tag) => !known.has(tag));
}
