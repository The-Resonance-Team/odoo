/**
 * Zambia chart account-code padding.
 *
 * l10n_zm_account sets `code_digits` to '7' (models/template_zm.py:12-15,
 * _get_zm_template_data). The chart template normalizes every account code to
 * that width with `f'{code:<0{code_digits}}'` (addons/account/models/
 * chart_template.py:548-553 in _pre_load_data, and :462 when matching an
 * existing account): left-aligned with '0' fill, i.e. trailing zeros, not
 * zfill. Inactive accounts (typically the parent-only group rows) keep their
 * code unchanged.
 */
export const ZM_CODE_DIGITS = 7;

/** Odoo's chart_template.py code normalization for one ZM account row. */
export function zmAccountCode(code: string, active: boolean = true): string {
  return active ? code.padEnd(ZM_CODE_DIGITS, '0') : code;
}
