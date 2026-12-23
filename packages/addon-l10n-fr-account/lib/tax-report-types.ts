/**
 * The structure of l10n_fr_account's tax report
 * (odoo-old/addons/l10n_fr_account/data/tax_report_data.xml), as generated
 * data. These are the shapes of `tax-report-bundle.json`; `tax-report.ts`
 * exposes the instance and `generate/tax-report.ts` writes it.
 */

/** A translated label: the en_US msgid and the fr_FR translation when present. */
export interface FrReportLabel {
  readonly en_US: string;
  readonly fr_FR?: string;
}

/**
 * Odoo's `_compute_foldability` result for this report
 * (odoo-old/addons/account/models/account_report.py:490-502).
 */
export type FrReportFoldability = 'always_unfolded' | 'never_unfolded' | 'foldable';

/** What a verbatim formula reads, following the Odoo engines. */
export interface FrReportReferences {
  /** Tax tag names of `tax_tags` formulas (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes of `aggregation` formulas. */
  readonly lineCodes: readonly string[];
  /** Account code prefixes of `account_codes` formulas (none in this report). */
  readonly accountCodes: readonly string[];
}

/** One `account.report.expression` record. */
export interface FrReportExpression {
  /**
   * Odoo xmlid, or null for the expression Odoo materializes from a line's
   * `aggregation_formula` shortcut (account_report.py:581-610), which has no
   * external id.
   */
  readonly xmlid: string | null;
  /** Where the expression comes from. */
  readonly origin: 'xml' | 'aggregation_formula';
  readonly label: string;
  readonly engine: string;
  /** Verbatim formula, including sign and spacing. */
  readonly formula: string;
  readonly subformula: string | null;
  /** Odoo default strict_range unless the XML sets another scope. */
  readonly dateScope: string;
  readonly carryoverTarget: string | null;
  readonly references: FrReportReferences;
  /** Source line of the XML record (or of the line shortcut). */
  readonly sourceLine: number;
}

/** One `account.report.line` record. */
export interface FrReportLine {
  readonly xmlid: string;
  readonly parentXmlid: string | null;
  readonly code: string | null;
  readonly name: FrReportLabel;
  /** Final stored level: the XML value when set, else computed from the parent (account_report.py:468-475). */
  readonly hierarchyLevel: number;
  /** Odoo XML-loader auto_sequence value (convert.py:473, :628-666). */
  readonly sequence: number;
  readonly foldability: FrReportFoldability;
  /** Non-empty `aggregation_formula` shortcut; empty fields only clear an old expression. */
  readonly aggregationFormula: string | null;
  readonly expressions: readonly FrReportExpression[];
  readonly sourceLine: number;
}

/** One `account.report.column` record. */
export interface FrReportColumn {
  readonly xmlid: string;
  readonly sequence: number;
  readonly name: FrReportLabel;
  readonly expressionLabel: string;
  readonly sourceLine: number;
}

/** The `account.report` record and everything nested in it. */
export interface FrTaxReport {
  readonly xmlid: string;
  readonly name: FrReportLabel;
  readonly countryRef: string;
  readonly rootReportRef: string;
  readonly sequence: number;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string;
  readonly integerRounding: string;
  readonly columns: readonly FrReportColumn[];
  /** Flat, in XML document order. */
  readonly lines: readonly FrReportLine[];
}
