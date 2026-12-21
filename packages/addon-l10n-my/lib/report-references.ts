import { MY_TAG_NAMES } from './bundle';
import { MY_TAX_REPORTS, type MyTaxReport } from './report';

/**
 * Query helpers over the ported SST-02 report structure. They answer what a
 * formula reads, so a caller can check it against the tax bundle without
 * evaluating anything: report rendering is not ported.
 */

function distinct(values: Iterable<string>): readonly string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      out.push(value);
    }
  }
  return out;
}

/** Distinct tax tag names read by tax_tags formulas, first-seen order. */
export function myReportTaxTagNames(
  reports: readonly MyTaxReport[] = MY_TAX_REPORTS,
): readonly string[] {
  return distinct(
    reports.flatMap((report) =>
      report.lines.flatMap((line) => line.expressions.flatMap((expr) => expr.references.tags)),
    ),
  );
}

/** Every line code defined by the reports, first-seen order. */
export function myReportLineCodes(
  reports: readonly MyTaxReport[] = MY_TAX_REPORTS,
): readonly string[] {
  return distinct(reports.flatMap((report) => report.lines.map((line) => line.code)));
}

/** Distinct line codes read by aggregation formulas, first-seen order. */
export function myReportAggregationLineCodes(
  reports: readonly MyTaxReport[] = MY_TAX_REPORTS,
): readonly string[] {
  return distinct(
    reports.flatMap((report) =>
      report.lines.flatMap((line) => line.expressions.flatMap((expr) => expr.references.lineCodes)),
    ),
  );
}

/**
 * Tax tag names read by the report but absent from the known tax tags
 * (the MY bundle by default): empty for the pinned data.
 */
export function myReportUnresolvedTaxTagNames(
  reports: readonly MyTaxReport[] = MY_TAX_REPORTS,
  knownTagNames: readonly string[] = MY_TAG_NAMES,
): readonly string[] {
  const known = new Set(knownTagNames);
  return myReportTaxTagNames(reports).filter((name) => !known.has(name));
}

/**
 * Aggregation line codes with no matching report line: empty for the pinned
 * data (every aggregation term resolves to a line code).
 */
export function myReportUnresolvedLineCodes(
  reports: readonly MyTaxReport[] = MY_TAX_REPORTS,
): readonly string[] {
  const defined = new Set(myReportLineCodes(reports));
  return myReportAggregationLineCodes(reports).filter((code) => !defined.has(code));
}
