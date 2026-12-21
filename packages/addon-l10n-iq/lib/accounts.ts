import type { IqAccountBundleRow } from './bundle';

/** code_digits of the IQ chart template (template_iq.py:9-13). */
export const IQ_CODE_DIGITS = '6';

/**
 * Odoo normalizes template account codes to code_digits with a left-aligned
 * zero fill, active rows only:
 * \`f'{values["code"]:<0{int(template_data.get("code_digits", 6))}}'
 * if values.get("active", True) else values["code"]\`
 * (addons/account/models/chart_template.py:548-553, also :462).
 * A code at least code_digits long is unchanged, including the IQ group
 * ranges such as '500600-500649'; inactive rows keep the raw code.
 */
export function normalizeIqAccountCode(code: string, active = true): string {
  if (!active) return code;
  return code.padEnd(Number(IQ_CODE_DIGITS), '0');
}

/**
 * The normalized code of one bundle row: code_digits is 6
 * (template_iq.py:9-13) and padding applies to active rows
 * (chart_template.py:548-553; the CSV active column, Odoo default true).
 */
export function iqAccountCode(row: IqAccountBundleRow): string {
  return normalizeIqAccountCode(row.code, row.active ?? true);
}
