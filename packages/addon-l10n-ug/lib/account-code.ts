/**
 * Account code normalization of the chart template.
 *
 * account/models/chart_template.py:462 and :549-553 pad every active
 * account code to the template's code_digits with zeros:
 * `f'{values["code"]:<0{code_digits}}'` (left-aligned, fill '0'); inactive
 * accounts keep their raw code. l10n_ug declares no code_digits
 * (template_ug.py:8-10 returns {}), so Odoo's default 6 applies
 * (chart_template.py:31 TEMPLATE_DATA_KEYS, :462 code_digits default 6).
 */

/** Odoo's code_digits default for the UG template (no code_digits key). */
export const UG_CODE_DIGITS = 6;

/**
 * Python's `f'{code:<0{UG_CODE_DIGITS}}'`: pad on the right with zeros to
 * six characters; longer codes are unchanged; inactive accounts keep the raw
 * code (chart_template.py:462).
 */
export function ugAccountCode(code: string, active = true): string {
  return active ? code.padEnd(UG_CODE_DIGITS, '0') : code;
}
