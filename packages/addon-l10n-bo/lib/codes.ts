import { BoTemplateError } from './errors';

/** code_digits of the BO chart template (template_bo.py:9-13). */
export const BO_CODE_DIGITS = '6';

/**
 * Odoo standardizes every template account code to the chart's code_digits by
 * left-justifying with zeros: f'{code:<0{code_digits}}'
 * (chart_template.py:548-553, repeated at :462 for existing accounts). BO
 * declares code_digits '6' and its codes have 3 to 5 characters, so every BO
 * code gains trailing zeros (for example 1112 -> 111200 and 53008 -> 530080).
 * A code at or beyond the width is unchanged (Python never truncates).
 */
export function padBoAccountCode(
  code: string,
  codeDigits: number | string = BO_CODE_DIGITS,
): string {
  const width = Number(codeDigits);
  if (!Number.isInteger(width) || width < 0) {
    throw new BoTemplateError('invalid_code_digits', `invalid code_digits: ${String(codeDigits)}`);
  }
  return code.length >= width ? code : code + '0'.repeat(width - code.length);
}

/**
 * The existing-account adoption match of chart_template.py:462-466: SQL
 * "code SIMILAR TO '<code>0*'", i.e. the template code followed by zeros.
 * SIMILAR TO treats '.' literally, so the template code is escaped as a
 * literal here too. (SIMILAR TO would also read '%' and '_' as wildcards; BO
 * codes are plain digits, where the two readings agree.)
 */
export function boAccountCodeFamily(code: string): RegExp {
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}0*$`);
}

/**
 * True when a stored account code belongs to a template code's zero family.
 * Source: chart_template.py:462-466.
 */
export function boMatchesAccountCodeFamily(code: string, candidate: string): boolean {
  return boAccountCodeFamily(code).test(candidate);
}
