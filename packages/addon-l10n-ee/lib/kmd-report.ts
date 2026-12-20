// Estonia KMD tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ee/data/account_tax_report_data.xml: 2 account.report
// (tax_report and the kmd_inf_tax_report section report), 1
// account.report.column and 31 account.report.line records with 54
// account.report.expression records (39 tax_tags, 13 aggregation, 2 external).
// Data lives in kmd-report.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// The EE XML root is plain <odoo> without auto_sequence, so Odoo's XML loader
// assigns no sequence and the Integer default 0 applies to every row
// (odoo/tools/convert.py:473-475, :661-665). foldability reproduces
// _compute_foldability (account_report.py:490-502). references records what
// each verbatim formula reads: tax_tags formulas name a tax tag with an
// optional leading '-' (_get_tax_tags_domain, account_account_tag.py:87-95);
// aggregation formulas are sums of line_code.expression_label terms
// (_get_aggregation_terms_details, account_report.py:972-995).
import { EE_TAG_NAMES, type EeTranslatedText } from './bundle';
import rawReport from './kmd-report.json';

export type EeReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface EeReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface EeReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly figureType: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: EeReportReferences;
}

export interface EeReportLine {
  readonly xmlid: string;
  /** null for helper lines such as "Number of cars". */
  readonly code: string | null;
  readonly name: EeTranslatedText;
  readonly hierarchyLevel: number;
  readonly hideIfZero: boolean;
  readonly parentXmlid: string | null;
  readonly foldability: EeReportFoldability;
  readonly sequence: number;
  readonly expressions: readonly EeReportExpression[];
}

export interface EeReportColumn {
  readonly xmlid: string;
  readonly figureType: string;
  readonly expressionLabel: string;
  readonly name: EeTranslatedText;
  readonly sequence: number;
}

export interface EeTaxReport {
  readonly xmlid: string;
  readonly name: EeTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly useSections: boolean;
  readonly sectionReportRefs: readonly string[];
  readonly sequence: number;
  readonly columns: readonly EeReportColumn[];
  readonly lines: readonly EeReportLine[];
}

export interface EeReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagsExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
}

const reportBundle = rawReport as unknown as {
  provenance: { readonly odooCommit: string; readonly source: string };
  counts: EeReportCounts;
  reports: readonly EeTaxReport[];
};

export const EE_KMD_REPORT_PROVENANCE = reportBundle.provenance;
export const EE_KMD_REPORT_COUNTS: EeReportCounts = reportBundle.counts;
export const EE_KMD_REPORTS: readonly EeTaxReport[] = reportBundle.reports;

/** The main KMD report; the KMD INF report is a section report wrapping it. */
export const EE_KMD_MAIN_REPORT_XMLID = 'tax_report';
export const EE_KMD_INF_REPORT_XMLID = 'kmd_inf_tax_report';

export function eeKmdReport(xmlid: string): EeTaxReport | undefined {
  return EE_KMD_REPORTS.find((report) => report.xmlid === xmlid);
}

export function eeKmdLines(
  reportXmlid: string = EE_KMD_MAIN_REPORT_XMLID,
): readonly EeReportLine[] {
  return eeKmdReport(reportXmlid)?.lines ?? [];
}

/**
 * Look up a line by its code, or by its xmlid for the codeless lines (12, 13
 * and the car counts have no code in the XML).
 */
export function eeKmdLine(lineRef: string): EeReportLine | undefined {
  for (const report of EE_KMD_REPORTS) {
    const line = report.lines.find(
      (candidate) => candidate.code === lineRef || candidate.xmlid === lineRef,
    );
    if (line) return line;
  }
  return undefined;
}

/** Look up one expression by line reference (code or xmlid) and expression label. */
export function eeKmdExpression(lineRef: string, label: string): EeReportExpression | undefined {
  return eeKmdLine(lineRef)?.expressions.find((expression) => expression.label === label);
}

/** Every tax tag named by a tax_tags expression, in document order. */
export function eeKmdTaxTagNames(): readonly string[] {
  const seen = new Set<string>();
  const names: string[] = [];
  for (const report of EE_KMD_REPORTS) {
    for (const line of report.lines) {
      for (const expression of line.expressions) {
        for (const tag of expression.references.tags) {
          if (seen.has(tag)) continue;
          seen.add(tag);
          names.push(tag);
        }
      }
    }
  }
  return names;
}

/**
 * Tax tags the report reads but the EE tax bundle never emits: manual
 * adjustment lines and the superseded 1² 22% lines. The report engine creates
 * no tag rows for them, so a caller must know they are report-only.
 */
export function eeKmdReportOnlyTaxTags(): readonly string[] {
  const bundleTags = new Set(EE_TAG_NAMES);
  return eeKmdTaxTagNames().filter((tag) => !bundleTags.has(tag));
}
