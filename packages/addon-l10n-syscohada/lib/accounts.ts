/**
 * Account-code helpers of account.chart.template
 * (addons/account/models/chart_template.py), shared by every chart template
 * and therefore by SYSCOHADA/SYSCEBNL.
 */

/**
 * Odoo pads every active account code to the template's code_digits with
 * trailing zeros: f'{code:<0{code_digits}}' (chart_template.py:462 for the
 * create/point path, chart_template.py:549-553 for the pre-load pass).
 * Inactive accounts keep their raw code because they are usually parents and
 * padding could collide (same lines). code_digits is '6' for both OHADA
 * templates (template_syscohada.py:12, template_syscebnl.py:13).
 */
export function padAccountCode(code: string, codeDigits: number, active = true): string {
  return active ? code.padEnd(codeDigits, '0') : code;
}

/**
 * Odoo matches an existing account with the SQL pattern code SIMILAR TO
 * '<prefix>0*' (chart_template.py:469-470): the existing code starts with the
 * template code and the remainder is zeros. Exact for the numeric
 * SYSCOHADA/SYSCEBNL codes; SIMILAR TO also treats '_' and '%' in the prefix as
 * wildcards, which this literal prefix comparison does not model.
 */
export function accountCodeMatches(code: string, prefix: string): boolean {
  return code.startsWith(prefix) && /^0*$/.test(code.slice(prefix.length));
}
