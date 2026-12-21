import { CZ_TAG_NAMES } from './bundle';
import {
  CZ_TAX_REPORT,
  type CzReportExpression,
  type CzReportLine,
  type CzTaxReport,
} from './report';

// Derived checks over the Czech VAT Return structure.
//
// These are not Odoo methods: they apply the model's own reference rules
// (account_report.py:969-995, account_account_tag.py:87-95) to the generated
// CZ_TAX_REPORT so a structural regression fails in a test instead of at
// report runtime. The report data stays in lib/report.ts.

/** Distinct tax tag names read by tax_tags expressions, in document order. */
export function reportTagReferences(report: CzTaxReport = CZ_TAX_REPORT): string[] {
  const seen = new Set<string>();
  const tags: string[] = [];
  for (const expression of report.lines.flatMap((line) => line.expressions)) {
    for (const tag of expression.references.tags) {
      if (seen.has(tag)) continue;
      seen.add(tag);
      tags.push(tag);
    }
  }
  return tags;
}

/**
 * Report tag references the chart's tax repartition lines do not define.
 * Odoo creates the missing account.account.tag rows from the report
 * expressions themselves (account_report.py:1008+), so this is a link list,
 * not an error.
 */
export function missingReportTags(
  report: CzTaxReport = CZ_TAX_REPORT,
  tagNames: readonly string[] = CZ_TAG_NAMES,
): string[] {
  const known = new Set(tagNames);
  return reportTagReferences(report).filter((tag) => !known.has(tag));
}

/** A report line by its code (section lines without a code are not findable). */
export function reportLineByCode(
  code: string,
  report: CzTaxReport = CZ_TAX_REPORT,
): CzReportLine | null {
  return report.lines.find((line) => line.code === code) ?? null;
}

/** One expression of a line, by line code and expression label. */
export function reportExpression(
  lineCode: string,
  label: string,
  report: CzTaxReport = CZ_TAX_REPORT,
): CzReportExpression | null {
  const line = reportLineByCode(lineCode, report);
  return line?.expressions.find((expression) => expression.label === label) ?? null;
}

/**
 * Line codes an aggregation formula reads that the report does not define,
 * in first-seen order. Empty when every aggregation target resolves.
 */
export function unresolvedAggregationTargets(report: CzTaxReport = CZ_TAX_REPORT): string[] {
  const codes = new Set(report.lines.map((line) => line.code));
  const unresolved: string[] = [];
  for (const expression of report.lines.flatMap((line) => line.expressions)) {
    for (const code of expression.references.lineCodes) {
      if (!codes.has(code) && !unresolved.includes(code)) unresolved.push(code);
    }
  }
  return unresolved;
}
