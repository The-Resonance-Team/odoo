/**
 * Niger VAT report structure as typed data (generated once; never reads
 * odoo-old at runtime).
 *
 * Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
 * addons/l10n_ne/data/account_tax_report_data.xml (315 lines): one
 * account.report (account_tax_report_ne), one account.report.column, 25
 * account.report.line and 22 account.report.expression records. Data lives in
 * report-bundle.json (generated deployment data, not linted source); this file
 * is its typed surface.
 *
 * `sequence` reproduces Odoo's XML-loader auto_sequence counter, `foldability`
 * _compute_foldability and `references` what each verbatim formula reads; see
 * generate/report.ts for the exact Odoo sources.
 */
import rawReport from './report-bundle.json';
import type { NeTranslatedText } from './types';

export type NeReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface NeReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula. */
  readonly accountCodes: readonly string[];
}

export interface NeReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: NeReportReferences;
}

export interface NeReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: NeTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: NeReportFoldability;
  readonly expressions: readonly NeReportExpression[];
}

export interface NeReportColumn {
  readonly xmlid: string;
  readonly name: NeTranslatedText;
  readonly expressionLabel: string;
  readonly sequence: number;
}

export interface NeTaxReport {
  readonly xmlid: string;
  readonly name: NeTranslatedText;
  readonly countryCode: string | null;
  readonly rootReportRef: string | null;
  readonly allowForeignVat: boolean | null;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly NeReportColumn[];
  readonly lines: readonly NeReportLine[];
}

interface NeRawReportBundle {
  readonly report: NeTaxReport;
}

/** The VAT Report (Déclaration TVA) of l10n_ne. */
export const NE_TAX_REPORT: NeTaxReport = (rawReport as unknown as NeRawReportBundle).report;
