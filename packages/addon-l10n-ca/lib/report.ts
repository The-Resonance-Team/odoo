// Canada tax report structure, generated from l10n_ca/data/tax_report.xml.
//
// Five reports: GST/HST, PST BC, PST MB, QST (Quebec) and PST SK. The Odoo
// report engine itself lives in the enterprise account_reports module, which is
// not in the pinned tree, so this module only carries the rows and their
// formulas; no evaluation or rendering behavior is claimed.
import rawReport from './report.json';
import type { CaTranslatedText } from './bundle';

export interface CaReportExpression {
  readonly xmlid: string;
  readonly label: string;
  readonly engine: string;
  readonly formula: string;
  readonly subformula: string | null;
}

export interface CaReportLine {
  readonly xmlid: string;
  readonly code: string | null;
  readonly name: CaTranslatedText;
  readonly hierarchyLevel: number | null;
  /** Line containing this one through `children_ids`, if any. */
  readonly parentXmlid: string | null;
  readonly aggregationFormula: string | null;
  readonly sequence: number;
  readonly expressions: readonly CaReportExpression[];
}

export interface CaReportColumn {
  readonly xmlid: string;
  readonly name: CaTranslatedText;
  readonly expressionLabel: string;
  readonly sequence: number;
}

export interface CaTaxReport {
  readonly xmlid: string;
  readonly name: CaTranslatedText;
  readonly rootReportXmlid: string | null;
  readonly countryCode: string | null;
  readonly allowForeignVat: boolean;
  readonly availabilityCondition: string | null;
  readonly sequence: number;
  readonly columns: readonly CaReportColumn[];
  readonly lines: readonly CaReportLine[];
}

export interface CaReportCounts {
  readonly reports: number;
  readonly columns: number;
  readonly lines: number;
  readonly expressions: number;
  readonly taxTagExpressions: number;
  readonly aggregationExpressions: number;
  readonly externalExpressions: number;
  readonly aggregationFormulaLines: number;
  readonly taxTagNames: number;
}

export interface CaReportProvenance {
  readonly module: string;
  readonly odooCommit: string;
  readonly source: string;
  readonly autoSequence: boolean;
}

const report = rawReport as {
  provenance: CaReportProvenance;
  counts: CaReportCounts;
  reports: readonly CaTaxReport[];
};

export const CA_REPORT_PROVENANCE: CaReportProvenance = report.provenance;
export const CA_REPORT_COUNTS: CaReportCounts = report.counts;
export const CA_TAX_REPORTS: readonly CaTaxReport[] = report.reports;

export function caReport(xmlid: string): CaTaxReport | undefined {
  return CA_TAX_REPORTS.find((entry) => entry.xmlid === xmlid);
}

/** Every line of every report, in report order. */
export function caReportLines(): readonly CaReportLine[] {
  return CA_TAX_REPORTS.flatMap((entry) => entry.lines);
}

/**
 * The tax tag names the `tax_tags` expressions read, sorted and unique
 * (e.g. `Ca90`, `CaBcA`, `CaQc101`). These are account.tag names applied to tax
 * repartition lines, not account codes.
 */
export function caTaxTagNames(): readonly string[] {
  const names = new Set<string>();
  for (const line of caReportLines()) {
    for (const expression of line.expressions) {
      if (expression.engine !== 'tax_tags') continue;
      for (const part of expression.formula.split('+')) {
        const name = part.trim().replace(/^-/, '');
        if (name) names.add(name);
      }
    }
  }
  return [...names].sort();
}

/**
 * The report line codes referenced by `aggregation` expressions and line
 * aggregation formulas (e.g. `Ca90`, `CaSk13`), sorted and unique.
 */
export function caAggregationLineCodes(): readonly string[] {
  const codes = new Set<string>();
  const read = (formula: string): void => {
    for (const match of formula.matchAll(/([A-Za-z][A-Za-z0-9_]*)\.[A-Za-z_]+/g)) {
      const code = match[1] as string;
      if (code !== 'CAD') codes.add(code);
    }
  };
  for (const line of caReportLines()) {
    if (line.aggregationFormula) read(line.aggregationFormula);
    for (const expression of line.expressions) {
      if (expression.engine === 'aggregation') read(expression.formula);
    }
  }
  return [...codes].sort();
}
