import raw from './tax-report-bundle.json';
import type {
  FrReportColumn,
  FrReportExpression,
  FrReportFoldability,
  FrReportLabel,
  FrReportLine,
  FrReportReferences,
  FrTaxReport,
} from './tax-report-types';

/**
 * The French tax report structure of Odoo 20's l10n_fr_account
 * (odoo-old/addons/l10n_fr_account/data/tax_report_data.xml), generated into
 * tax-report-bundle.json by generate/tax-report.ts. The report engine that
 * evaluates these formulas is not part of this package.
 */
export type {
  FrReportColumn,
  FrReportExpression,
  FrReportFoldability,
  FrReportLabel,
  FrReportLine,
  FrReportReferences,
  FrTaxReport,
};

export const FR_TAX_REPORT: FrTaxReport = raw as unknown as FrTaxReport;

/** The line with the given Odoo code (e.g. 'box_A1'), if any. */
export function frReportLine(code: string): FrReportLine | undefined {
  return FR_TAX_REPORT.lines.find((line) => line.code === code);
}

/** The line with the given xmlid, if any. */
export function frReportLineByXmlid(xmlid: string): FrReportLine | undefined {
  return FR_TAX_REPORT.lines.find((line) => line.xmlid === xmlid);
}

/** Every tax tag name the report's tax_tags expressions read, in first-seen order. */
export function frTaxTagNames(): string[] {
  const names: string[] = [];
  for (const line of FR_TAX_REPORT.lines) {
    for (const expression of line.expressions) {
      for (const tag of expression.references.tags) if (!names.includes(tag)) names.push(tag);
    }
  }
  return names;
}

/** The expressions Odoo materializes from a line's aggregation_formula shortcut. */
export function frShortcutExpressions(): FrReportExpression[] {
  return FR_TAX_REPORT.lines.flatMap((line) =>
    line.expressions.filter((expression) => expression.origin === 'aggregation_formula'),
  );
}
