// New Zealand GST report structure, transcribed from the pinned Odoo 20 source.
//
// Provenance: odoo-old @67611077d3ee,
// addons/l10n_nz/data/account_tax_report_data.xml (142 lines, auto_sequence):
// one account.report, 1 column, 15 lines and 7 expressions. Data lives in
// report.json (deployment data, not linted source); this file is its typed
// surface.
//
// Derived values follow the ORM, not the XML text alone:
// - sequence: the XML sets none. Odoo's loader shares one auto_sequence
//   counter across the whole file (odoo/tools/convert.py:628) and gives the
//   next multiple of 10 to every record whose model has a sequence field and
//   whose values omit it (convert.py:471-474, :662-666). account.report,
//   account.report.column and account.report.line have a sequence field
//   (account_report.py:54, :441, :1048); account.report.expression does not.
//   Hence report 10, column 20, lines 30-170 in document order.
// - hierarchyLevel: stored compute with readonly=False
//   (account_report.py:424-431, :468-475). The XML value wins where declared
//   (the two sections and box 15 declare 0); otherwise a child is
//   parent level + 3 under a level-0 parent, + 2 otherwise.
// - foldability: _compute_foldability (account_report.py:490-502). This
//   report declares no groupby, and an aggregation_formula shortcut creates
//   an aggregation expression through its inverse (account_report.py:458,
//   :581-582, :593-625), so a line with a shortcut counts as an aggregation
//   line even when the XML declares no expression for it.
//
// The shortcut-created expression rows themselves are ORM loading and are out
// of scope; aggregationFormula and aggregationLineCodes record the shortcut.

import rawReport from './report.json';
import type { NzTranslatedText } from './types';

export type NzReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface NzReportReferences {
  /** Tax tag names read by a tax_tags formula (name with any leading '-' removed). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface NzReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** No XML value and no default on the expression model: null. */
  readonly figureType: string | null;
  /** Odoo default strict_range; the XML sets none. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: NzReportReferences;
}

export interface NzReportLine {
  readonly xmlid: string;
  /** Odoo code; null for the two sections and box 15, which declare none. */
  readonly code: string | null;
  readonly name: NzTranslatedText;
  readonly parentXmlid: string | null;
  readonly hierarchyLevel: number;
  readonly sequence: number;
  readonly foldability: NzReportFoldability;
  /** The aggregation_formula shortcut, or null. */
  readonly aggregationFormula: string | null;
  /** Line codes read by aggregationFormula. */
  readonly aggregationLineCodes: readonly string[];
  readonly expressions: readonly NzReportExpression[];
}

export interface NzReportColumn {
  readonly xmlid: string;
  readonly name: NzTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default monetary (account_report.py:1051). */
  readonly figureType: string;
  readonly sequence: number;
}

export interface NzGstReport {
  readonly xmlid: string;
  readonly name: NzTranslatedText;
  readonly rootReportRef: string;
  readonly countryRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly NzReportColumn[];
  readonly lines: readonly NzReportLine[];
}

export const NZ_GST_REPORT: NzGstReport = rawReport as unknown as NzGstReport;
