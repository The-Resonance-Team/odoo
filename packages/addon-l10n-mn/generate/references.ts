/**
 * What a report expression formula reads, following the Odoo engine code.
 *
 * tax_tags: _get_tax_tags_domain (account_account_tag.py:87-95) searches the
 * tag named formula.lstrip('-'); whitespace is not part of a tag name.
 * aggregation: _get_aggregation_terms_details (account_report.py:969-991)
 * removes whitespace and parentheses, splits on [-+/*], drops numeric terms
 * and reads each remaining 'line_code.expression_label' term; an
 * if_other_expr_(above|below)(line.expr, ...) subformula adds its reference.
 * account_codes: ACCOUNT_CODES_ENGINE_TERM_REGEX (account_report.py:30-35).
 */

export interface ExpressionReferences {
  readonly tags: readonly string[];
  readonly lineCodes: readonly string[];
  readonly accountCodes: readonly string[];
}

const EMPTY: ExpressionReferences = { tags: [], lineCodes: [], accountCodes: [] };

function taxTagReferences(formula: string): ExpressionReferences {
  const tag = formula.trim().replace(/^-+/, '');
  if (tag === '') return EMPTY;
  return { tags: [tag], lineCodes: [], accountCodes: [] };
}

function aggregationReferences(formula: string, subformula: string | null): ExpressionReferences {
  const codes: string[] = [];
  const add = (code: string): void => {
    if (code && !codes.includes(code)) codes.push(code);
  };
  for (const term of formula.replace(/[\s()]/g, '').split(/[-+/*]/)) {
    if (!term || /^([0-9]*[.])?[0-9]*$/.test(term)) continue;
    add(term.split('.')[0] ?? '');
  }
  const other = subformula?.match(/if_other_expr_(?:above|below)\((?<line>.+)[.](?<label>.+),.+\)/);
  if (other?.groups) add(other.groups['line'] ?? '');
  return { tags: [], lineCodes: codes, accountCodes: [] };
}

export function expressionReferences(
  engine: string,
  formula: string,
  subformula: string | null,
): ExpressionReferences {
  if (engine === 'tax_tags') return taxTagReferences(formula);
  if (engine === 'aggregation') return aggregationReferences(formula, subformula);
  return EMPTY;
}
