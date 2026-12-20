// Portugal VAT report structure, generated once from
// odoo-old/addons/l10n_pt/data/account_tax_report.xml (Odoo 20 @67611077d3ee,
// 615 lines: 1 account.report, 1 column, 57 lines, 41 expressions).
//
// The XML is Odoo's safe-loader data for the periodic VAT declaration
// (Declaração Periódica de IVA), rooted on account.generic_tax_report. This
// module carries the declarative structure only: the ORM rows, rendering and
// the report engine are out of scope. Regenerate with generate/report.ts.
import rawReport from './report.json';

import type { PtTranslatedText } from './bundle';

/** One account.report.expression record, with the formula kept verbatim. */
export interface PtReportExpression {
  readonly xmlid: string;
  readonly label: string;
  /** Odoo engine: 'tax_tags' or 'aggregation' for this report. */
  readonly engine: string;
  /** Verbatim formula, e.g. '-trp_base_3' or 'trp_base_12.balance'. */
  readonly formula: string;
  readonly subformula: string | null;
}

/** One account.report.line record with its nested children. */
export interface PtReportLine {
  readonly xmlid: string;
  readonly name: PtTranslatedText;
  readonly code: string | null;
  readonly hierarchyLevel: number | null;
  readonly aggregationFormula: string | null;
  readonly expressions: readonly PtReportExpression[];
  readonly children: readonly PtReportLine[];
}

/** One account.report.column record. */
export interface PtReportColumn {
  readonly xmlid: string;
  readonly name: PtTranslatedText;
  readonly expressionLabel: string;
}

/** The account.report header and its whole line tree. */
export interface PtTaxReport {
  readonly xmlid: string;
  readonly name: PtTranslatedText;
  readonly rootReportXmlid: string | null;
  readonly countryXmlid: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly columns: readonly PtReportColumn[];
  readonly lines: readonly PtReportLine[];
}

export const PT_TAX_REPORT: PtTaxReport = rawReport as unknown as PtTaxReport;

/** Depth-first flattening of the line tree, parents before children. */
export function ptReportLines(report: PtTaxReport = PT_TAX_REPORT): readonly PtReportLine[] {
  const walk = (lines: readonly PtReportLine[]): PtReportLine[] =>
    lines.flatMap((line) => [line, ...walk(line.children)]);
  return walk(report.lines);
}

/** Every expression of every line, in line order. */
export function ptReportExpressions(
  report: PtTaxReport = PT_TAX_REPORT,
): readonly PtReportExpression[] {
  return ptReportLines(report).flatMap((line) => line.expressions);
}

/**
 * The distinct tax tag names the report's tax_tags expressions read, with the
 * leading '-' of a credit formula stripped, in first-reference order.
 */
export function ptTaxTagNames(report: PtTaxReport = PT_TAX_REPORT): readonly string[] {
  const names: string[] = [];
  for (const expression of ptReportExpressions(report)) {
    if (expression.engine !== 'tax_tags') continue;
    const name = expression.formula.replace(/^-/, '');
    if (!names.includes(name)) names.push(name);
  }
  return names;
}

/** The line codes an aggregation formula references ('<code>.balance' terms). */
export function ptAggregationLineCodes(report: PtTaxReport = PT_TAX_REPORT): readonly string[] {
  const codes: string[] = [];
  for (const line of ptReportLines(report)) {
    if (!line.aggregationFormula) continue;
    for (const match of line.aggregationFormula.matchAll(/([A-Za-z0-9_]+)\.balance/g)) {
      const code = match[1] as string;
      if (!codes.includes(code)) codes.push(code);
    }
  }
  return codes;
}
