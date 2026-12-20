// Luxembourg tax report structure (generated once; never reads odoo-old at runtime).
//
// Provenance: generated from odoo-old (Odoo 20) commit 67611077d3ee,
// addons/l10n_lu/data/tax_report/{section_1,section_2,sections_34,tax_report}.xml
// (__manifest__.py data order): 4 account.report records (the main Tax Report
// plus sections I, II and III/IV), 3 columns, 162 lines and 134 expressions
// (128 tax_tags, 4 aggregation, 2 external). Data lives in
// report-bundle.json (generated deployment data, not linted source); this
// file is its typed surface.
//
// Sequence values reproduce Odoo's XML-loader auto_sequence counter
// (odoo/tools/convert.py:620-666): one counter per file, shared by every
// record of a model with a sequence field (account.report,
// account.report.column, account.report.line), incremented before returning
// and skipped when the XML sets sequence explicitly. hierarchyLevel is the
// XML value when declared, else account.report.line._compute_hierarchy_level
// (account/models/account_report.py:463-470). foldability reproduces
// _compute_foldability (account_report.py:490-502) for this data.
import type { LuTranslatedText } from './bundle';
import rawReport from './report-bundle.json';

export type LuReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface LuReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes formula (none in this data). */
  readonly accountCodes: readonly string[];
}

export interface LuReportExpression {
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
  readonly references: LuReportReferences;
}

export interface LuReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: LuTranslatedText;
  readonly hierarchyLevel: number;
  readonly parentXmlid: string | null;
  readonly sequence: number;
  readonly foldability: LuReportFoldability;
  readonly hideIfZero: boolean;
  readonly expressions: readonly LuReportExpression[];
}

export interface LuReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: LuTranslatedText;
  readonly expressionLabel: string;
  /** Odoo default monetary when the XML sets no figure_type. */
  readonly figureType: string;
}

export interface LuReport {
  readonly xmlid: string;
  readonly name: LuTranslatedText;
  readonly countryRef: string | null;
  readonly rootReportRef: string | null;
  readonly sequence: number;
  readonly availabilityCondition: string | null;
  readonly allowForeignVat: boolean;
  readonly useSections: boolean;
  readonly filterMultiCompany: string | null;
  readonly filterHierarchy: string | null;
  readonly sectionReportXmlids: readonly string[];
  readonly columns: readonly LuReportColumn[];
  /** Flat depth-first list; children follow their parent and name it in parentXmlid. */
  readonly lines: readonly LuReportLine[];
}

export interface LuReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagsExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
  readonly referencedTagNames: number;
  readonly referencedLineCodes: number;
}

export interface LuReportProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly files: readonly string[];
}

interface RawReportBundle {
  readonly provenance: LuReportProvenance;
  readonly counts: LuReportCounts;
  readonly tagNames: readonly string[];
  readonly lineCodes: readonly string[];
  readonly reports: readonly LuReport[];
}

const reportBundle = rawReport as unknown as RawReportBundle;

export const LU_REPORT_PROVENANCE: LuReportProvenance = reportBundle.provenance;
export const LU_REPORT_COUNTS: LuReportCounts = reportBundle.counts;
/** Four reports in __manifest__ load order: sections I, II, III/IV, then the main report. */
export const LU_TAX_REPORTS: readonly LuReport[] = reportBundle.reports;
/** Distinct tax tag names referenced by tax_tags expressions, sorted. */
export const LU_REPORT_TAG_NAMES: readonly string[] = reportBundle.tagNames;
/** Distinct line codes referenced by aggregation expressions, sorted. */
export const LU_REPORT_LINE_CODES: readonly string[] = reportBundle.lineCodes;
