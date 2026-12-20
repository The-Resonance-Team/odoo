// Dutch VAT report structure (generated from
// odoo-old/addons/l10n_nl/data/account_tax_report_data.xml at commit
// 67611077d3ee; the package never reads odoo-old at runtime).
//
// The report is data, not an engine: nothing here evaluates a formula.
// Sequences, hierarchy levels and foldability are Odoo's computed values for
// this XML, reproduced by generate/report.ts.
import rawReport from './report-bundle.json';
import { parseNlAggregationFormula, type NlAggregationTerm } from './report-formula';
import type { NlReportCounts, NlReportLine, NlTaxReport } from './report-types';
import { parseNlTaxTagFormula } from './tax-tag-name';

interface RawReportBundle {
  readonly report: NlTaxReport;
  readonly counts: NlReportCounts;
}

const data = rawReport as unknown as RawReportBundle;

/** The whole Dutch VAT report, with nested lines. */
export const NL_TAX_REPORT: NlTaxReport = data.report;
/** Pinned record counts of the report XML. */
export const NL_REPORT_COUNTS: NlReportCounts = data.counts;

/** A line flattened out of the report tree, with its parent and depth. */
export interface NlFlatReportLine {
  readonly line: NlReportLine;
  readonly parentCode: string | null;
  readonly depth: number;
}

/** Flatten the report lines in document pre-order. */
export function flattenNlTaxReportLines(report: NlTaxReport = NL_TAX_REPORT): NlFlatReportLine[] {
  const flat: NlFlatReportLine[] = [];
  const walk = (lines: readonly NlReportLine[], parentCode: string | null, depth: number): void => {
    for (const line of lines) {
      flat.push({ line, parentCode, depth });
      walk(line.children, line.code ?? parentCode, depth + 1);
    }
  };
  walk(report.lines, null, 0);
  return flat;
}

/** Find one report line by its code, or null. */
export function nlTaxReportLine(
  code: string,
  report: NlTaxReport = NL_TAX_REPORT,
): NlReportLine | null {
  return flattenNlTaxReportLines(report).find((entry) => entry.line.code === code)?.line ?? null;
}

/** A tax_tags expression resolved to the tag it reads. */
export interface NlTaxTagExpression {
  readonly lineCode: string | null;
  readonly expressionLabel: string;
  readonly formula: string;
  readonly tagName: string;
  readonly negate: boolean;
}

/** Every tax_tags expression of the report, with its parsed tag name and sign. */
export function nlTaxTagExpressions(report: NlTaxReport = NL_TAX_REPORT): NlTaxTagExpression[] {
  return flattenNlTaxReportLines(report).flatMap(({ line }) =>
    line.expressions
      .filter((expression) => expression.engine === 'tax_tags')
      .map((expression) => ({
        lineCode: line.code,
        expressionLabel: expression.label,
        formula: expression.formula,
        ...parseNlTaxTagFormula(expression.formula),
      })),
  );
}

/** Every aggregation term of the report, tagged with the line it is written on. */
export function nlAggregationTerms(report: NlTaxReport = NL_TAX_REPORT): NlAggregationTerm[] {
  return flattenNlTaxReportLines(report).flatMap(({ line }) =>
    line.expressions
      .filter((expression) => expression.engine === 'aggregation')
      .flatMap((expression) => parseNlAggregationFormula(expression.formula, line.code)),
  );
}

export type { NlAggregationTerm, NlReportLine, NlTaxReport };
