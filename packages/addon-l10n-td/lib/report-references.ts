import type { TdReportExpression } from './report-types';

/** What one report expression formula reads. */
export interface TdReportReferences {
  /** Tax tag names read by a tax_tags formula (account.account.tag.name). */
  readonly tags: readonly string[];
  /** Report line codes read by an aggregation formula. */
  readonly lineCodes: readonly string[];
}

/**
 * What one report expression formula reads, following Odoo 20.
 *
 * tax_tags: `_get_tax_tags_domain` searches the single tag named
 * `formula.lstrip('-')` (account/models/account_account_tag.py:87-95).
 *
 * aggregation: `_get_aggregation_terms_details` removes whitespace and
 * parentheses, splits on `-+/*`, and reads the line code before the dot of
 * every non-numeric term (account/models/account_report.py:969-991).
 */
export function reportExpressionReferences(expression: TdReportExpression): TdReportReferences {
  if (expression.engine === 'tax_tags') {
    return { tags: [expression.formula.replace(/^-+/, '')], lineCodes: [] };
  }
  const lineCodes: string[] = [];
  for (const term of expression.formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [lineCode] = term.split('.');
    if (lineCode && !lineCodes.includes(lineCode)) lineCodes.push(lineCode);
  }
  return { tags: [], lineCodes };
}
