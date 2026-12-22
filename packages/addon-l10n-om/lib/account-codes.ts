/**
 * Odoo's account-code normalization for the OM template.
 *
 * _load formats every active account code with f'{code:<0{code_digits}}'
 * (addons/account/models/chart_template.py:548-553): left-aligned in a field
 * of code_digits characters, zero-filled on the right. l10n_om sets
 * code_digits '6' (addons/l10n_om/models/template_om.py:8-12). Inactive rows
 * are typically parents and keep their code unchanged, to avoid collisions.
 *
 * The OM bundle already carries 6-digit codes, so for it this is the identity;
 * the rule still matters for any shorter code (Odoo's own example: '1001'
 * becomes '100100', not '001001').
 */
export function omAccountCode(code: string, active: boolean | null, codeDigits = '6'): string {
  if (active === false) return code;
  return code.padEnd(Number(codeDigits), '0');
}
