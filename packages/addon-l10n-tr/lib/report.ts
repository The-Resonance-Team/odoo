// Türkiye KDV and stamp tax report structures (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_tr/data/account_tax_report_data.xml (KDV: 1 account.report,
// 2 columns, 36 lines, 50 expressions) and account_tax_report_stamp_tax.xml
// (stamp tax: 1 account.report, 2 columns, 10 lines, 16 expressions). Data
// lives in report-bundle.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// `sequence` reproduces Odoo's XML loader auto_sequence counter
// (odoo/tools/convert.py:628, :661-664): each file starts at 0 and every
// account.report/column/line record takes the next multiple of 10 in
// document order; expressions have no sequence field. `foldability`
// reproduces _compute_foldability (account_report.py:490-502) with no
// groupby set: a line with children is always_unfolded, otherwise a line
// aggregating another line (or an external value) is never_unfolded, and
// everything else is always_unfolded.
//
// `references` records what each verbatim formula reads, following the
// model code: tax_tags formulas name a tax tag, with the optional leading
// '-' normalized (account_account_tag.py:87-95); aggregation formulas are
// sums of line_code.expression_label terms (account_report.py:972-995);
// account_codes formulas would name account code prefixes
// (ACCOUNT_CODES_ENGINE_TERM_REGEX, account_report.py:28-35) but this data
// has none.
import rawBundle from './report-bundle.json';
import type { TrTranslatedText } from './bundle';

export type TrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface TrReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface TrReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags or aggregation in this data. */
  readonly engine: string;
  /** Verbatim XML formula, including sign, newlines and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: TrReportReferences;
}

export interface TrReportLine {
  readonly xmlid: string;
  /** XML code; null for the stamp tax total lines, which set none. */
  readonly code: string | null;
  readonly name: TrTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number | null;
  readonly foldability: TrReportFoldability;
  readonly expressions: readonly TrReportExpression[];
}

export interface TrReportColumn {
  readonly xmlid: string;
  readonly sequence: number | null;
  readonly name: TrTranslatedText;
  readonly expressionLabel: string;
  /** XML figure_type; null means the Odoo field default applies (not claimed here). */
  readonly figureType: string | null;
}

export interface TrTaxReport {
  readonly xmlid: string;
  readonly name: TrTranslatedText;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean | null;
  readonly availabilityCondition: string | null;
  readonly sequence: number | null;
  readonly columns: readonly TrReportColumn[];
  readonly lines: readonly TrReportLine[];
}

interface TrRawReportBundle {
  readonly provenance: {
    readonly module: string;
    readonly odooCommit: string;
    readonly sources: readonly string[];
  };
  readonly reports: readonly TrTaxReport[];
}

const bundle = rawBundle as unknown as TrRawReportBundle;

export const TR_REPORT_PROVENANCE = bundle.provenance;
export const TR_TAX_REPORTS: readonly TrTaxReport[] = bundle.reports;

function reportByXmlid(xmlid: string): TrTaxReport {
  const found = TR_TAX_REPORTS.find((report) => report.xmlid === xmlid);
  if (!found) throw new Error(`missing report ${xmlid} in report-bundle.json`);
  return found;
}

/** The KDV (VAT) report, account_tax_report_data.xml. */
export const TR_KDV_REPORT: TrTaxReport = reportByXmlid('turkey_tax_report');
/** The stamp tax report, account_tax_report_stamp_tax.xml. */
export const TR_STAMP_TAX_REPORT: TrTaxReport = reportByXmlid('stamp_tax_report');

/** Every expression of a report, depth-first in line order. */
export function trReportExpressions(report: TrTaxReport): readonly TrReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}
