// Brazilian tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20 @67611077d3ee),
// addons/l10n_br/data/account_tax_report_data.xml by
// generate/tax-report-bundle.ts: 16 account.report, 16 account.report.column,
// 135 account.report.line and 135 account.report.expression records (86
// explicit tax_tags expressions plus 49 implicit aggregation expressions from
// the aggregation_formula shortcut). Data lives in tax-report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// Sequence numbers reproduce Odoo's XML loader auto_sequence counter
// (odoo/tools/convert.py:626-666) and foldability the _compute_foldability
// result (account/models/account_report.py:490-502). Fields the XML does not
// set keep their database defaults and are not recorded here.
import type { BrTranslatedText } from './chart';
import rawReport from './tax-report-bundle.json';

export interface BrReportReferences {
  /** Tax tag names read by a tax_tags formula. */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in this data). */
  readonly accountCodes: readonly string[];
}

export interface BrReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  /** Verbatim XML formula, or the shortcut formula for an implicit expression. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: BrReportReferences;
}

export type BrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface BrReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: BrTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: BrReportFoldability;
  readonly expressions: readonly BrReportExpression[];
}

export interface BrReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: BrTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface BrTaxReport {
  readonly xmlid: string;
  readonly name: BrTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly BrReportColumn[];
  /** Depth-first: a line precedes its children, parentXmlid links them. */
  readonly lines: readonly BrReportLine[];
}

export interface BrTaxReportBundle {
  readonly provenance: { readonly odooCommit: string; readonly xml: string };
  readonly counts: {
    readonly reports: number;
    readonly columns: number;
    readonly lines: number;
    readonly expressions: number;
  };
  readonly reports: readonly BrTaxReport[];
}

export const BR_TAX_REPORTS: BrTaxReportBundle = rawReport as unknown as BrTaxReportBundle;
