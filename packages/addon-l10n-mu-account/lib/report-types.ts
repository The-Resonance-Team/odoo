// Typed surface of the Mauritius VAT3 report structure
// (l10n_mu_account data/tax_report-mu.xml). The rows live in
// report-lines.ts; report.ts derives Odoo's stored values and exposes
// MU_TAX_REPORT.

export type MuReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

export interface MuReportReferences {
  /** Tax tag names read by a tax_tags expression (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation expression. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes read by an account_codes expression (none here). */
  readonly accountCodes: readonly string[];
}

/** One expression as the XML declares it. */
export interface MuReportExpressionSource {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  /** Verbatim XML formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula?: string;
  /** Odoo default strict_range when the XML sets no scope. */
  readonly dateScope?: string;
  readonly carryoverTarget?: string;
  readonly figureType?: string;
}

/** One expression with its stored defaults and the references it reads. */
export interface MuReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly figureType: string | null;
  /** Always 0: this XML root has no auto_sequence. */
  readonly sequence: number;
  readonly references: MuReportReferences;
}

/** One report line as the XML declares it (document order). */
export interface MuReportLineSource {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: string;
  readonly parentXmlid: string | null;
  /** XML value when the record sets hierarchy_level; it wins over the compute. */
  readonly hierarchyLevel?: number;
  readonly expressions: readonly MuReportExpressionSource[];
}

/** One report line with Odoo's effective stored values. */
export interface MuReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: string;
  readonly parentXmlid: string | null;
  readonly hierarchyLevel: number;
  /** Always 0: this XML root has no auto_sequence. */
  readonly sequence: number;
  readonly foldability: MuReportFoldability;
  readonly expressions: readonly MuReportExpression[];
}

export interface MuReportColumn {
  readonly xmlid: string;
  /** Always 0: this XML root has no auto_sequence. */
  readonly sequence: number;
  readonly name: string;
  readonly expressionLabel: string;
  readonly figureType: string;
}

export interface MuTaxReport {
  readonly xmlid: string;
  readonly name: string;
  readonly countryRef: string;
  readonly rootReportRef: string;
  /** Always 0: this XML root has no auto_sequence. */
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly searchBar: boolean;
  readonly loadMoreLimit: number;
  readonly defaultOpeningDateFilter: string;
  readonly filterDateRange: boolean;
  readonly filterUnfoldAll: boolean;
  readonly filterGrowthComparison: boolean;
  readonly filterPeriodComparison: boolean;
  readonly filterJournals: boolean;
  readonly filterPartner: boolean;
  readonly filterShowDraft: boolean;
  readonly filterUnreconciled: boolean;
  readonly filterMultiCompany: string;
  readonly columns: readonly MuReportColumn[];
  readonly lines: readonly MuReportLine[];
}
