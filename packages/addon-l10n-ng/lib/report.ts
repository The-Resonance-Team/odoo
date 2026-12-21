// Nigeria VAT and withholding-VAT report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee by
// generate/report.ts:
//   addons/l10n_ng/data/tax_report.xml (VAT Report: 1 report, 1 column,
//     27 lines, 28 expressions of which 8 come from the aggregation_formula /
//     external_formula shortcuts)
//   addons/l10n_ng/data/withholding_vat_report.xml (WH VAT Returns (form 006):
//     1 report, 1 column, 2 lines, 2 expressions)
// Data lives in report-bundle.json (generated deployment data, not linted
// source); this file is its typed surface. Both XML files lack
// auto_sequence, so every sequence is the Integer default 0. Regenerate only
// by re-running the one-off generator against the pinned commit.
import rawReport from './report-bundle.json';

export type NgReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface NgReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

/** Whether the expression is an XML record or made by a line formula shortcut. */
export type NgReportExpressionOrigin = 'xml' | 'shortcut';

export interface NgReportExpression {
  /** Null for expressions Odoo creates from a shortcut; those records have no xmlid. */
  readonly xmlid: string | null;
  readonly label: string;
  /** Odoo engine: text, tax_tags, aggregation or external in these reports. */
  readonly engine: string;
  /** Verbatim formula; shortcut formulas are left-stripped like account_report.py:640. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  /** Set by an external shortcut (account_report.py:629-630) or the XML. */
  readonly figureType: string | null;
  readonly origin: NgReportExpressionOrigin;
  readonly references: NgReportReferences;
}

export interface NgReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: { readonly en_US?: string };
  /** Resolved like _compute_hierarchy_level, or the explicit XML value. */
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: NgReportFoldability;
  readonly expressions: readonly NgReportExpression[];
}

export interface NgReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: { readonly en_US?: string };
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface NgTaxReport {
  readonly xmlid: string;
  readonly name: { readonly en_US?: string };
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly NgReportColumn[];
  readonly lines: readonly NgReportLine[];
}

interface NgReportBundle {
  readonly reports: readonly NgTaxReport[];
}

const bundle = rawReport as unknown as NgReportBundle;

export const NG_TAX_REPORTS: readonly NgTaxReport[] = bundle.reports;

function reportByXmlid(xmlid: string): NgTaxReport {
  const found = bundle.reports.find((report) => report.xmlid === xmlid);
  if (!found) throw new Error(`missing report ${xmlid}`);
  return found;
}

export const NG_VAT_REPORT: NgTaxReport = reportByXmlid('l10n_ng_tax_report');
export const NG_WITHHOLDING_VAT_REPORT: NgTaxReport = reportByXmlid('l10n_ng_wh_vat_report');

/** Every expression of a report, in document order. */
export function ngReportExpressions(report: NgTaxReport): readonly NgReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}
