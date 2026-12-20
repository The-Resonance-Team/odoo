// Gabon VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ga/data/account_tax_report_data.xml (1034 lines): one
// account.report (account_tax_report_ga), 2 account.report.column, 78
// account.report.line and 75 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML root has no auto_sequence attribute, so the Odoo loader assigns no
// automatic sequence (odoo/tools/convert.py:628, :661-666): the report and its
// columns keep the Integer default 0, and every line carries its explicit
// sequence. `hierarchyLevel` reproduces _compute_hierarchy_level
// (account_report.py:470-478) with the two explicit XML values (GA_VAT and
// GA_CSS at 0) taking precedence; `foldability` reproduces
// _compute_foldability (account_report.py:490-502) for this data (no groupby).
//
// `references` records what each verbatim formula reads, following the model
// code: a tax_tags formula names a tax tag, with only leading '-' removed
// (_get_tax_tags_domain, account_account_tag.py:87-95); an aggregation formula
// is a sum of line_code.expression_label terms (_get_aggregation_terms_details,
// account_report.py:969-992); no account_codes expression exists here. Text,
// external and custom formulas are opaque, so they record no references.
import type { GaTranslatedText } from './types';
import rawReport from './report-bundle.json';

export type GaReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface GaReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface GaReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: aggregation, tax_tags or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: GaReportReferences;
}

export interface GaReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: GaTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: GaReportFoldability;
  readonly expressions: readonly GaReportExpression[];
}

export interface GaReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: GaTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface GaTaxReport {
  readonly xmlid: string;
  readonly name: GaTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly columns: readonly GaReportColumn[];
  readonly lines: readonly GaReportLine[];
}

export const GA_TAX_REPORT = rawReport as unknown as GaTaxReport;

/** Lines are stored depth first; the code is unique per report. */
export function gaReportLineByCode(code: string): GaReportLine | undefined {
  return GA_TAX_REPORT.lines.find((line) => line.code === code);
}

/** Distinct tax tag names the report's tax_tags expressions read. */
export function gaReportTagNames(): readonly string[] {
  const names = new Set<string>();
  for (const line of GA_TAX_REPORT.lines) {
    for (const expression of line.expressions) {
      for (const tag of expression.references.tags) names.add(tag);
    }
  }
  return [...names];
}
