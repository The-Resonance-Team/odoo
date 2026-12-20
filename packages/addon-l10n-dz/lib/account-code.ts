/** Digits l10n_dz pads account codes to (l10n_dz/models/template_dz.py:12). */
export const DZ_CODE_DIGITS = 6;

/**
 * Account code padding of the Algerian chart.
 *
 * l10n_dz declares code_digits 6 (l10n_dz/models/template_dz.py:9-13).
 * account.chart.template pads every active account code with
 * `f'{code:<0{code_digits}}'` (account/models/chart_template.py:462 and
 * :548-553): left-aligned, zero-filled on the right to six characters. An
 * inactive account keeps its code unchanged, and a code longer than six
 * characters is not truncated.
 */
export function dzAccountCode(code: string, active = true): string {
  return active ? code.padEnd(DZ_CODE_DIGITS, '0') : code;
}
