import type { MnAccountBundleRow } from './bundle';

/**
 * Account-code normalization of the MN chart template.
 *
 * Odoo pads account codes to the template's code_digits with '0' on the right:
 * `f'{code:<0{code_digits}}'` (chart_template.py:548-553, :459-462). Inactive
 * accounts are typically parents and are skipped to avoid code collisions.
 * The MN template sets code_digits '8' (template_mn.py:9-13); every shipped
 * account code is already 8 characters, so this is a no-op on the bundle and
 * only matters for caller-supplied codes.
 */
export const MN_CODE_DIGITS = 8;

export function padMnAccountCode(code: string, active = true): string {
  return active ? code.padEnd(MN_CODE_DIGITS, '0') : code;
}

/** The normalized code of a bundle account row (all rows are active). */
export function mnAccountCode(account: MnAccountBundleRow): string {
  return padMnAccountCode(account.code);
}
