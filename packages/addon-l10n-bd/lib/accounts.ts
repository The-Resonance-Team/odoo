import type { BdAccountBundleRow } from './bundle';

/**
 * Effective account code width: l10n_bd's `_get_bd_template_data` returns {}
 * (template_bd.py:9-11), so the account chart default of 6 applies
 * (chart_template.py:462, 549, 900).
 */
export const BD_CODE_DIGITS = 6;

/**
 * Account code normalization applied before loading (chart_template.py:462 and
 * 549-553): an active account's code is right-padded with zeros to code_digits,
 * while an inactive parent account keeps its raw code so it cannot collide with
 * a child.
 */
export function bdAccountCode(code: string, active: boolean, codeDigits = BD_CODE_DIGITS): string {
  return active ? code.padEnd(codeDigits, '0') : code;
}

/** The account.account values Odoo derives from a bundle row. */
export interface BdAccountValues {
  readonly code: string;
  readonly active: boolean;
  readonly reconcile: boolean;
  readonly nonTrade: boolean;
}

/**
 * `internal_group` is the account type before its first underscore
 * (account_account.py:716-722).
 */
function internalGroup(accountType: string): string {
  return accountType.split('_', 1)[0];
}

/**
 * `_compute_reconcile` (account_account.py:739-745): false for the income,
 * expense and equity groups, true for receivable and payable types, false for
 * every other type.
 */
function computedReconcile(accountType: string): boolean {
  const group = internalGroup(accountType);
  if (group === 'income' || group === 'expense' || group === 'equity') return false;
  return accountType === 'asset_receivable' || accountType === 'liability_payable';
}

/**
 * Effective account values: the CSV fields with Odoo's account.account
 * defaults for the ones it leaves empty. `active` defaults true and
 * `non_trade` false (account_account.py:64, 151); `reconcile` is the CSV
 * value when given, else the `_compute_reconcile` result
 * (account_account.py:739-745). The code is normalized by bdAccountCode.
 */
export function bdAccountValues(
  row: BdAccountBundleRow,
  codeDigits = BD_CODE_DIGITS,
): BdAccountValues {
  const active = row.active ?? true;
  return {
    code: bdAccountCode(row.code, active, codeDigits),
    active,
    reconcile: row.reconcile ?? computedReconcile(row.accountType),
    nonTrade: row.nonTrade ?? false,
  };
}
