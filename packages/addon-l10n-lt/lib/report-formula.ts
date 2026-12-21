/**
 * Parsers for the formulas of the Lithuanian VAT declaration report.
 *
 * Odoo stores report formulas as strings and interprets them per engine:
 * - tax_tags formulas name a tax tag, a leading '-' meaning a negative sign
 *   (formula.lstrip('-') in _get_tax_tags_domain, account_account_tag.py:87-95).
 * - aggregation formulas are sums of line_code.expression_label terms
 *   (_get_aggregation_terms_details, account_report.py:972-995).
 * - external formulas are inputs; the subformula carries options such as
 *   'editable;rounding=0' (account_report.py:606-611).
 */

/** A term of an aggregation formula: line code and expression label. */
export interface LtAggregationTerm {
  readonly lineCode: string;
  readonly expressionLabel: string;
}

/**
 * _get_aggregation_terms_details for one formula (account_report.py:972-995):
 * whitespace and parentheses are removed, the formula splits on -+/*, numeric
 * terms (coefficients) are skipped and every remaining term is
 * line_code.expression_label, deduplicated in first-seen order.
 */
export function ltAggregationTerms(formula: string): readonly LtAggregationTerm[] {
  const terms: LtAggregationTerm[] = [];
  const seen = new Set<string>();
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    const parts = term.split('.');
    if (parts.length !== 2 || !parts[0] || !parts[1]) {
      throw new Error(`aggregation formula: bad term '${term}' in ${formula}`);
    }
    if (seen.has(term)) continue;
    seen.add(term);
    terms.push({ lineCode: parts[0], expressionLabel: parts[1] });
  }
  return terms;
}

/** A tax_tags formula: tag name plus the sign of its leading '-'. */
export interface LtTaxTagFormula {
  readonly name: string;
  readonly negated: boolean;
}

/** _get_tax_tags_domain's formula reading (account_account_tag.py:87-95). */
export function ltTaxTagFormula(formula: string): LtTaxTagFormula {
  const name = formula.replace(/^-+/, '');
  return { name, negated: name !== formula };
}

/** Options an external expression's subformula carries. */
export interface LtExternalFormula {
  readonly editable: boolean;
  /** Decimal places to round to; null when the subformula sets none. */
  readonly rounding: number | null;
}

/**
 * Read an external subformula (account_report.py:606-611): semicolon-separated
 * options, 'editable' and 'rounding=<n>'; absent or empty means neither.
 */
export function ltExternalFormula(subformula: string | null | undefined): LtExternalFormula {
  if (!subformula) return { editable: false, rounding: null };
  let editable = false;
  let rounding: number | null = null;
  for (const raw of subformula.split(';')) {
    const option = raw.trim();
    if (option === 'editable') editable = true;
    else if (option.startsWith('rounding=')) {
      const value = Number(option.slice('rounding='.length));
      if (Number.isNaN(value)) {
        throw new Error(`external subformula: bad rounding in ${subformula}`);
      }
      rounding = value;
    }
  }
  return { editable, rounding };
}
