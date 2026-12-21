import { KZ_TAG_NAMES } from './bundle';
import { KZ_TAX_REPORT, type KzTaxReport } from './report';

/**
 * Resolution audit of a KZ tax report against the tax tag names.
 *
 * The account.report engine resolves a tax_tags formula by tag name
 * (addons/account/models/account_account_tag.py:87-95) and an aggregation
 * formula by line_code.expression_label (addons/account/models/account_report.py:
 * 969-995), so a reference that matches nothing silently contributes zero.
 * Duplicate xmlids are also listed: Odoo's loader updates the existing record,
 * so the later XML occurrence wins and the earlier line loses its expression
 * (odoo/orm/models.py:4625-4700).
 */
export interface KzReportAudit {
  /** Distinct tag names read by tax_tags expressions, first-seen order. */
  readonly taxTagReferences: readonly string[];
  /** Tag references absent from the tax bundle (sorted). */
  readonly unresolvedTaxTags: readonly string[];
  /** Tax bundle tag names no report expression reads (sorted). */
  readonly unusedTaxTags: readonly string[];
  /** Distinct line codes read by aggregation expressions, first-seen order. */
  readonly aggregationCodes: readonly string[];
  /** Aggregation line codes no report line defines (sorted). */
  readonly unresolvedAggregationCodes: readonly string[];
  readonly duplicateLineXmlids: readonly string[];
  /** Non-null line codes defined more than once. */
  readonly duplicateLineCodes: readonly string[];
  readonly duplicateExpressionXmlids: readonly string[];
}

function duplicates<T>(values: readonly T[]): T[] {
  const seen = new Set<T>();
  const repeated = new Set<T>();
  for (const value of values) {
    if (seen.has(value)) repeated.add(value);
    seen.add(value);
  }
  return [...repeated];
}

export function auditKzReport(
  report: KzTaxReport = KZ_TAX_REPORT,
  tagNames: readonly string[] = KZ_TAG_NAMES,
): KzReportAudit {
  const expressions = report.lines.flatMap((line) => line.expressions);

  const tagReferences: string[] = [];
  const seenTags = new Set<string>();
  const aggregationCodes: string[] = [];
  const seenCodes = new Set<string>();
  for (const expression of expressions) {
    for (const tag of expression.references.tags) {
      if (seenTags.has(tag)) continue;
      seenTags.add(tag);
      tagReferences.push(tag);
    }
    for (const code of expression.references.lineCodes) {
      if (seenCodes.has(code)) continue;
      seenCodes.add(code);
      aggregationCodes.push(code);
    }
  }

  const knownTags = new Set(tagNames);
  const knownCodes = new Set(
    report.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
  );

  return {
    taxTagReferences: tagReferences,
    unresolvedTaxTags: tagReferences.filter((tag) => !knownTags.has(tag)).sort(),
    unusedTaxTags: tagNames.filter((tag) => !seenTags.has(tag)).sort(),
    aggregationCodes,
    unresolvedAggregationCodes: aggregationCodes.filter((code) => !knownCodes.has(code)).sort(),
    duplicateLineXmlids: duplicates(report.lines.map((line) => line.xmlid)),
    duplicateLineCodes: duplicates(
      report.lines.flatMap((line) => (line.code === null ? [] : [line.code])),
    ),
    duplicateExpressionXmlids: duplicates(expressions.map((expression) => expression.xmlid)),
  };
}
