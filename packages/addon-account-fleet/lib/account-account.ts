// Pure port of the account_fleet extension of account.account.
// Source: odoo-old/addons/account_fleet/models/account_account.py (pinned
// 67611077d3ee):
//   _onchange_account_type :12-17
// The onchange machinery and the super() call stay in the caller: this
// function only decides the vehicle flag.

import type { AccountType } from '@odoo/addon-account';

/**
 * The account types that may require a vehicle (account_account.py:15),
 * repeated by the view's invisible expression (views/account_account_views.xml:9).
 */
export const VEHICLE_ACCOUNT_TYPES: readonly AccountType[] = [
  'asset_fixed',
  'expense',
  'expense_depreciation',
  'expense_other',
  'income_other',
];

/**
 * `_onchange_account_type` (:12-17): a vehicle-requiring account that moves to
 * another account type loses the flag; every other case keeps it. The values
 * are read after the super onchange, which may have changed them.
 */
export function computeIsVehicleAccountOnTypeChange(
  isVehicleAccount: boolean | null,
  accountType: AccountType | null,
): boolean {
  const flagged = isVehicleAccount ?? false;
  if (flagged && (accountType === null || !VEHICLE_ACCOUNT_TYPES.includes(accountType))) {
    return false;
  }
  return flagged;
}
