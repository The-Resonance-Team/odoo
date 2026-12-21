/**
 * The two expression formula grammars used by the Dutch VAT report.
 *
 * Only the syntax is parsed, never evaluated: the report engine is out of
 * scope. Aggregation formulas are sums and differences of
 * `LINE_CODE.expression_label` terms, as written in
 * data/account_tax_report_data.xml.
 */

/** One term of an aggregation formula, with the sign it is added with. */
export interface NlAggregationTerm {
  /** The line the formula is written on, if the caller knows it. */
  readonly lineCode: string | null;
  readonly sourceLineCode: string;
  readonly columnLabel: string;
  /** 1 for a '+' term (including the first), -1 for a '-' term. */
  readonly sign: 1 | -1;
}

/**
 * Parse an aggregation formula such as
 * 'NL_VAT_5a.tax - NL_VAT_5b.tax' into its signed terms.
 */
export function parseNlAggregationFormula(
  formula: string,
  lineCode: string | null = null,
): NlAggregationTerm[] {
  const terms: NlAggregationTerm[] = [];
  let sign: 1 | -1 = 1;
  for (const token of formula.split(/\s+/).filter((entry) => entry !== '')) {
    if (token === '+') {
      sign = 1;
      continue;
    }
    if (token === '-') {
      sign = -1;
      continue;
    }
    const dot = token.indexOf('.');
    if (dot <= 0 || dot === token.length - 1) {
      throw new Error(`unsupported aggregation term: ${token}`);
    }
    terms.push({
      lineCode,
      sourceLineCode: token.slice(0, dot),
      columnLabel: token.slice(dot + 1),
      sign,
    });
  }
  return terms;
}
