// Kazakhstan Form 300.00 tax report structure (generated once; never reads
// odoo-old at runtime).
//
// Provenance: generated from the pinned Odoo 20 l10n_kz source
// addons/l10n_kz/data/tax_report.xml: one account.report, 2
// account.report.column, 55 account.report.line and 59
// account.report.expression records (58 unique expression xmlids: the XML
// repeats l10n_kz_tr_expression_300_00_025_1_tax on lines 025_1 and 025_2).
// Data lives in report-bundle.json (generated deployment data, not linted
// source); this file is its typed surface.
//
// Reproduced from Odoo's XML loading:
// - sequence is null: the source root <odoo> has no auto_sequence, so the
//   loader sets no sequence (odoo/tools/convert.py:628, :661-665); the ORM
//   reads the stored NULL as 0.
// - hierarchyLevel is the explicit XML value or _compute_hierarchy_level
//   (addons/account/models/account_report.py:468-475): parent level +3 under a
//   title (level 0), +2 otherwise, 1 for roots without a parent.
// - foldability is _compute_foldability (:490-502) with no groupby: children
//   are always_unfolded, otherwise aggregation/external expressions are
//   never_unfolded and everything else is always_unfolded.
// - code is null when the XML has no code field (the ORM stores NULL).
// - dateScope is the ORM default strict_range; column figureType the ORM
//   default monetary when the XML sets none.

import type { KzTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type KzReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface KzReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in KZ). */
  readonly accountCodes: readonly string[];
}

export interface KzReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation, external or text in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly figureType: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: KzReportReferences;
}

export interface KzReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: KzTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  /** null = not set by the XML; the ORM default 0 applies. */
  readonly sequence: number | null;
  readonly foldability: KzReportFoldability;
  readonly expressions: readonly KzReportExpression[];
}

export interface KzReportColumn {
  readonly xmlid: string;
  readonly name: KzTranslatedText;
  readonly expressionLabel: string;
  readonly figureType: string;
  /** null = not set by the XML; the ORM default 0 applies. */
  readonly sequence: number | null;
}

export interface KzTaxReport {
  readonly xmlid: string;
  readonly name: KzTranslatedText;
  readonly rootReportRef: string | null;
  readonly countryRef: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  /** null = not set by the XML; the ORM default 0 applies. */
  readonly sequence: number | null;
  readonly columns: readonly KzReportColumn[];
  readonly lines: readonly KzReportLine[];
}

export const KZ_TAX_REPORT: KzTaxReport = rawReport as unknown as KzTaxReport;
