/**
 * Account-report formula parsing shared by the report structure and its
 * verification. It is implementation, not an entry point.
 */

/** Odoo's tag-name normalization (account_report.py:807-821, account_account_tag.py:87-95). */
export function lvTaxTagName(formula: string): string {
  return formula.trim().replace(/\s+/g, ' ').replace(/^-+/, '');
}

export interface LvAggregationTerm {
  readonly lineCode: string;
  readonly label: string;
}

/**
 * Mirrors _get_aggregation_terms_details (account_report.py:969-992): split on
 * the operators after dropping whitespace and parentheses, skip the empty and
 * numeric terms, and read each remaining term as line_code.expression_label.
 */
export function lvAggregationTerms(formula: string): readonly LvAggregationTerm[] {
  const terms: LvAggregationTerm[] = [];
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const [lineCode, label] = term.split('.');
    if (!lineCode || !label) throw new Error(`invalid aggregation term: ${term}`);
    terms.push({ lineCode, label });
  }
  return terms;
}
