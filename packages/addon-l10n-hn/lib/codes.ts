/** code_digits of the HN chart template (template_hn.py:9-13). */
export const HN_CODE_DIGITS = '9';

/**
 * Odoo standardizes every template account code to the chart's code_digits by
 * left-justifying with zeros: f'{code:<0{code_digits}}'
 * (chart_template.py:548-553, repeated at :462 for existing accounts). HN
 * declares code_digits '9' and all 34 HN codes already have 9 characters, so
 * for HN data this is the identity; a shorter code gains trailing zeros and a
 * longer one is unchanged (Python never truncates).
 */
export function padHnAccountCode(
  code: string,
  codeDigits: number | string = HN_CODE_DIGITS,
): string {
  const width = Number(codeDigits);
  if (!Number.isInteger(width) || width < 0) {
    throw new RangeError(`invalid code_digits: ${String(codeDigits)}`);
  }
  return code.length >= width ? code : code + '0'.repeat(width - code.length);
}

/**
 * The existing-account adoption match of chart_template.py:462-466: SQL
 * "code SIMILAR TO '<code>0*'", i.e. the template code followed by zeros.
 * SIMILAR TO treats '.' literally, so the template code is escaped as a
 * literal here too. (SIMILAR TO would also read '%' and '_' as wildcards; HN
 * codes are dotted digits, where the two readings agree.)
 */
export function hnAccountCodeFamily(code: string): RegExp {
  const escaped = code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp(`^${escaped}0*$`);
}

/** True when a stored account code belongs to a template code's zero family. */
export function hnMatchesAccountCodeFamily(code: string, candidate: string): boolean {
  return hnAccountCodeFamily(code).test(candidate);
}
