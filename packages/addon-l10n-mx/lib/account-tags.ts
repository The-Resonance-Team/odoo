// Pure port of the l10n_mx account.account extension.
//
// Source: odoo-old/addons/l10n_mx/models/account_account.py:8-23 (create) and
// odoo-old/addons/account/models/account_account.py:716-722
// (_get_internal_group / _compute_internal_group, used by the tag choice).
//
// Odoo's create() runs after the ORM has created the accounts: it reads the
// two balance tags (raise_if_not_found=False), keeps accounts that belong to a
// company whose country is MX, whose internal group is not 'off' and that
// carry neither balance tag, then links the debit tag for asset/expense groups
// and the credit tag for every other group. Recordsets, the ORM write and the
// actual tag records stay in the caller.

import { isMexicoCountryCode } from './mexico';

/** account.account.internal_group selection (account_account.py:99-111). */
export type MxInternalGroup = 'equity' | 'asset' | 'liability' | 'income' | 'expense' | 'off';

/** Resolved xmlid of the debit-balance tag (l10n_mx/data/account.account.tag.csv). */
export const MX_DEBIT_BALANCE_TAG_XMLID = 'l10n_mx.tag_debit_balance_account';

/** Resolved xmlid of the credit-balance tag (l10n_mx/data/account.account.tag.csv). */
export const MX_CREDIT_BALANCE_TAG_XMLID = 'l10n_mx.tag_credit_balance_account';

/**
 * `_get_internal_group`: the account type's first underscore segment, e.g.
 * `asset_receivable` -> `asset`, `off_balance` -> `off`. Odoo assigns it
 * only when account_type is set; account_type is required, so the empty case
 * returns null instead of Odoo's False.
 * Source: account_account.py:716-722.
 */
export function mxAccountInternalGroup(accountType: string): MxInternalGroup | null {
  if (accountType === '') return null;
  return accountType.split('_')[0] as MxInternalGroup;
}

export interface MxAccountTagInput {
  /** `company_ids.mapped('country_code')`: any MX company makes the account Mexican. */
  readonly companyCountryCodes: readonly string[];
  readonly internalGroup: MxInternalGroup;
  /** `tag_ids & (credit_tag + debit_tag)`: one of the two balance tags is already set. */
  readonly hasBalanceTag: boolean;
  /**
   * Both tags exist in the database. Odoo returns the accounts unchanged when
   * `env.ref` does not find them (raise_if_not_found=False); default true.
   */
  readonly balanceTagsAvailable?: boolean;
}

/**
 * The balance tag Odoo links on a newly created Mexican account, or null when
 * it leaves the account untouched. `asset` and `expense` get the debit tag;
 * every other group except `off` gets the credit tag.
 * Source: account_account.py:8-23 (DEBIT_GROUPS at :19).
 */
export function mxBalanceTagForAccount(
  input: MxAccountTagInput,
): typeof MX_DEBIT_BALANCE_TAG_XMLID | typeof MX_CREDIT_BALANCE_TAG_XMLID | null {
  if (!(input.balanceTagsAvailable ?? true)) return null;
  if (!input.companyCountryCodes.some(isMexicoCountryCode)) return null;
  if (input.internalGroup === 'off') return null;
  if (input.hasBalanceTag) return null;
  const debitGroups: readonly MxInternalGroup[] = ['asset', 'expense'];
  return debitGroups.includes(input.internalGroup)
    ? MX_DEBIT_BALANCE_TAG_XMLID
    : MX_CREDIT_BALANCE_TAG_XMLID;
}
