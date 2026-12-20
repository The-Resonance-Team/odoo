/**
 * Account-code width of the Kuwait chart template.
 *
 * _get_kw_template_data sets code_digits '6' (l10n_kw/models/template_kw.py:8-12).
 */
export const KW_CODE_DIGITS = '6';

/**
 * Odoo's code_digits normalization of one account row.
 *
 * account.chart.template normalizes a code both while matching an existing
 * account (account/models/chart_template.py:459-462) and in _pre_load_data
 * before creation (chart_template.py:548-553):
 *
 *   f'{code:<0{code_digits}}' if values.get('active', True) else code
 *
 * An active code is left-aligned and zero-filled to the template width; an
 * inactive code (typically a parent/group row) is left untouched so it cannot
 * collide with a real account. With the KW bundle every active code is already
 * six digits, so the shipped rows are unchanged; a shorter active code gets
 * Odoo's right padding (a 4-digit '1001' becomes '100100').
 */
export function kwAccountCode(row: { readonly code: string; readonly active: boolean }): string {
  return row.active ? row.code.padEnd(Number(KW_CODE_DIGITS), '0') : row.code;
}
