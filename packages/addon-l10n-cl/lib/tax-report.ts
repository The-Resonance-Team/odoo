// Chile tax report structure.
//
// Provenance: odoo-old (Odoo 20 @67611077d3ee)
// addons/l10n_cl/data/account_tax_report_data.xml, generated into
// tax-report.json by generate/bundle.ts. The ORM records and the report
// engine are not ported: this is the structure (report, column, lines,
// expressions) with the sequence Odoo's auto_sequence loader assigns.
import rawReport from './tax-report.json';
import type { ClTranslatedText } from './i18n';

export interface ClReportColumn {
  readonly xmlid: string;
  readonly name: ClTranslatedText | null;
  readonly expressionLabel: string | null;
  /** Odoo's auto_sequence value (10, 20, ...). */
  readonly sequence: number;
}

export interface ClReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** 'tax_tags' for every expression of this report. */
  readonly engine: string;
  /** The verbatim formula, e.g. '-Ventas Netas Gravadas con IVA'. */
  readonly formula: string;
}

export interface ClReportLine {
  readonly xmlid: string;
  readonly name: ClTranslatedText | null;
  readonly parentXmlid: string | null;
  /** Odoo's auto_sequence value; the report's records are numbered in document order. */
  readonly sequence: number;
  readonly expressions: readonly ClReportExpression[];
}

export interface ClTaxReport {
  readonly xmlid: string;
  readonly name: ClTranslatedText | null;
  /** `account.generic_tax_report`, the report this one extends. */
  readonly rootReportXmlid: string | null;
  /** `base.cl`. */
  readonly countryXmlid: string | null;
  readonly allowForeignVat: boolean | null;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly ClReportColumn[];
  readonly lines: readonly ClReportLine[];
}

export interface ClTaxReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
}

const source = rawReport as {
  provenance: Record<string, unknown>;
  counts: ClTaxReportCounts;
  report: ClTaxReport;
};

export const CL_TAX_REPORT_PROVENANCE = source.provenance;
export const CL_TAX_REPORT_COUNTS: ClTaxReportCounts = source.counts;
export const CL_TAX_REPORT: ClTaxReport = source.report;

/** A tag name an expression reads, with the sign its formula applies. */
export interface ClTaxTagReference {
  readonly lineXmlid: string;
  readonly expressionXmlid: string;
  readonly tagName: string;
  readonly negated: boolean;
}

/**
 * The tax tag names read by the report's tax_tags expressions. Every formula
 * here is a single tag name with an optional leading '-', so this is a plain
 * parse; an empty formula yields no reference.
 */
export function clTaxTagReferences(
  report: ClTaxReport = CL_TAX_REPORT,
): readonly ClTaxTagReference[] {
  const references: ClTaxTagReference[] = [];
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      if (expression.engine !== 'tax_tags') continue;
      const formula = expression.formula.trim();
      if (formula === '') continue;
      const negated = formula.startsWith('-');
      const tagName = negated ? formula.slice(1) : formula.replace(/^\+/, '');
      references.push({
        lineXmlid: line.xmlid,
        expressionXmlid: expression.xmlid,
        tagName,
        negated,
      });
    }
  }
  return references;
}

/** Every line of the report, parents before children (the stored order). */
export function clReportLineByXmlid(
  xmlid: string,
  report: ClTaxReport = CL_TAX_REPORT,
): ClReportLine | undefined {
  return report.lines.find((line) => line.xmlid === xmlid);
}

/** A line's direct children, in stored order. */
export function clReportChildren(
  parentXmlid: string,
  report: ClTaxReport = CL_TAX_REPORT,
): readonly ClReportLine[] {
  return report.lines.filter((line) => line.parentXmlid === parentXmlid);
}
