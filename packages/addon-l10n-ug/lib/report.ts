// Uganda tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_ug/data/account_tax_report_data.xml (637 lines): 3 account.report
// records (the Sections C and D report, the Section F report and the
// tax_report_ug root that sets them as sections), 4 account.report.column, 42
// account.report.line and 62 account.report.expression records. Data lives in
// report-bundle.json (generated deployment data, not linted source); this file
// is its typed surface.
//
// The XML root is plain <odoo>, with no auto_sequence, so every sequence field
// keeps Odoo's Integer storage default 0 (odoo/orm/fields_numeric.py:32-33) and
// the records order by id, i.e. document order. hierarchyLevel is the stored
// _compute_hierarchy_level value (account_report.py:468-475); foldability is
// _compute_foldability (account_report.py:490-502). references records what
// each verbatim formula reads: tax_tags formulas name a tax tag (leading '-'
// stripped, account_account_tag.py:87-95), aggregation formulas are sums of
// line_code.expression_label terms (_get_aggregation_terms_details,
// account_report.py:972-995); text and external formulas are literal strings.
import rawBundle from './report-bundle.json';

export interface UgReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface UgReportExpression {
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
  readonly documentOrder: number;
  readonly references: UgReportReferences;
}

export interface UgReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: { readonly en_US?: string };
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: 'always_unfolded' | 'never_unfolded' | 'foldable';
  readonly documentOrder: number;
  readonly expressions: readonly UgReportExpression[];
  readonly children: readonly UgReportLine[];
}

export interface UgReportColumn {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string };
  readonly expressionLabel: string;
  readonly figureType: string;
  readonly sequence: number;
  readonly documentOrder: number;
}

export interface UgReport {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string };
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly rootReportRef: string | null;
  readonly useSections: boolean;
  readonly sectionReportRefs: readonly string[];
  readonly sequence: number;
  readonly documentOrder: number;
  readonly columns: readonly UgReportColumn[];
  readonly lines: readonly UgReportLine[];
}

export interface UgReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly tax_tags: number;
  readonly aggregation: number;
  readonly external: number;
}

interface UgReportBundle {
  readonly provenance: Record<string, unknown>;
  readonly counts: UgReportCounts;
  readonly reports: readonly UgReport[];
}

const bundle = rawBundle as unknown as UgReportBundle;

export const UG_REPORT_PROVENANCE = bundle.provenance;
export const UG_REPORT_COUNTS: UgReportCounts = bundle.counts;
export const UG_TAX_REPORTS: readonly UgReport[] = bundle.reports;

/** Every line of a report, parents before their children (document order). */
export function flattenUgReportLines(report: UgReport): readonly UgReportLine[] {
  return report.lines.flatMap((line) => [line, ...flattenLine(line)]);
}

function flattenLine(line: UgReportLine): readonly UgReportLine[] {
  return line.children.flatMap((child) => [child, ...flattenLine(child)]);
}
