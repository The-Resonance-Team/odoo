import type { KmAggregationTerm, KmReportExpression, KmTaxReport } from './report-types';
import type { KmTax } from './types';

/**
 * What the report's formulas reference, ported from the account engines:
 * tax_tags formulas name a tag, aggregation formulas name line codes.
 */

/**
 * The tag name Odoo searches for a tax_tags formula: the formula minus its
 * leading '-' characters, exactly Python's `formula.lstrip('-')`
 * (account_account_tag.py:87-95). '+' and whitespace are not stripped.
 */
export function taxTagName(formula: string): string {
  return formula.replace(/^-+/, '');
}

/** Every tag name declared by the report's tax_tags expressions, first-seen order. */
export function taxTagNames(report: KmTaxReport): readonly string[] {
  const names = new Set<string>();
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      if (expression.engine === 'tax_tags') names.add(taxTagName(expression.formula));
    }
  }
  return [...names];
}

/**
 * The details of one aggregation formula, ported from
 * `_get_aggregation_terms_details` (account_report.py:972-995): whitespace
 * and parentheses are removed, the string is split on [-+/*], numeric and empty
 * terms are dropped and every other term is `line_code.expression_label`.
 */
export function aggregationTerms(formula: string): readonly KmAggregationTerm[] {
  const terms: KmAggregationTerm[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const parts = term.split('.');
    if (parts.length !== 2) throw new Error(`malformed aggregation term: ${term}`);
    terms.push({ lineCode: parts[0] as string, expressionLabel: parts[1] as string });
  }
  return terms;
}

/** Every line code read by an aggregation expression, first-seen order. */
export function aggregationLineCodes(report: KmTaxReport): readonly string[] {
  const codes = new Set<string>();
  for (const line of report.lines) {
    for (const expression of line.expressions) {
      if (expression.engine !== 'aggregation') continue;
      for (const term of aggregationTerms(expression.formula)) codes.add(term.lineCode);
    }
  }
  return [...codes];
}

/**
 * Tag names the taxes reference but the report does not declare. Odoo maps
 * each CSV tag name through `_get_tag_mapper` and raises a RedirectWarning
 * when the country has no such tax tag (chart_template.py:1288-1345); the
 * report's tax_tags expressions create those tags (account_report.py:807-824).
 * An empty result means every tax tag resolves.
 */
export function missingTaxTagNames(
  taxes: readonly KmTax[],
  report: KmTaxReport,
): readonly string[] {
  const declared = new Set(taxTagNames(report));
  const missing = new Set<string>();
  for (const tax of taxes) {
    for (const line of tax.repartitionLines) {
      for (const tag of line.tagNames) if (!declared.has(tag)) missing.add(tag);
    }
  }
  return [...missing];
}

/** Every expression of a report, in document order. */
export function reportExpressions(report: KmTaxReport): readonly KmReportExpression[] {
  return report.lines.flatMap((line) => line.expressions);
}
