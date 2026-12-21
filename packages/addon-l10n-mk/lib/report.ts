// North Macedonia VAT-04 tax report structure (generated once; never reads
// odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_mk/data/tax_report.xml (343 lines): one account.report
// (l10n_mk_vat_04), 2 account.report.column, 22 account.report.line and 32
// account.report.expression records. Data lives in report-bundle.json
// (generated deployment data, not linted source); this file is its typed
// surface.
//
// The XML sets no sequence: `sequence` reproduces Odoo's XML loader
// auto_sequence counter (10, 20, ... shared across every record of a model
// having a sequence field; odoo/tools/convert.py:628, :662-666), so the report
// is 10, columns 20-30 and lines 40-250 in depth-first document order.
// `hierarchyLevel` is the XML value when set and otherwise
// _compute_hierarchy_level (account_report.py:468-475). `foldability`
// reproduces _compute_foldability (account_report.py:488-502) with no
// groupby. `references` records what each verbatim formula reads, following
// _get_tax_tags_domain (account_account_tag.py:87-95) for tax_tags and
// _get_aggregation_terms_details (account_report.py:969-995) for aggregation;
// external formulas are opaque and record none.
import type { MkTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type MkReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MkReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none here). */
  readonly accountCodes: readonly string[];
}

export interface MkReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: tax_tags, aggregation or external in this report. */
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  readonly references: MkReportReferences;
}

export interface MkReportLine {
  readonly xmlid: string;
  readonly code: string;
  readonly name: MkTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: MkReportFoldability;
  readonly expressions: readonly MkReportExpression[];
}

export interface MkReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: MkTranslatedText;
  readonly expressionLabel: string;
}

export interface MkTaxReport {
  readonly xmlid: string;
  readonly name: MkTranslatedText;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly sequence: number;
  readonly columns: readonly MkReportColumn[];
  readonly lines: readonly MkReportLine[];
}

export const MK_TAX_REPORT: MkTaxReport = rawReport as unknown as MkTaxReport;
