/**
 * German account and journal rules.
 *
 * Ported from addons/l10n_de/models/account_account.py and
 * addons/l10n_de/models/account_journal.py (Odoo 20). The functions decide
 * from plain values; the ORM write/search side stays with the caller.
 */

/**
 * account_account.py:8-20 `account.account.write`: a German company may not
 * change an account code once a move line references the account. Only
 * accounts that belong to the current company and whose code actually
 * changes are considered.
 */
export interface AccountCodeChange {
  readonly companyId: number;
  /** `account_fiscal_country_id.code` of the current company. */
  readonly fiscalCountryCode: string | null;
  readonly nextCode: string;
  readonly accounts: readonly {
    readonly id: number;
    readonly code: string | null;
    readonly companyIds: readonly number[];
  }[];
  /** Accounts for which `account.move.line` has at least one row. */
  readonly accountIdsWithMoveLines: ReadonlySet<number>;
}

export const ACCOUNT_CODE_CHANGE_ERROR = 'You can not change the code of an account.';

/** The Odoo UserError message, or null when the write is allowed. */
export function accountCodeChangeError(change: AccountCodeChange): string | null {
  if (change.fiscalCountryCode !== 'DE') return null;
  const affected = change.accounts.filter(
    (account) => account.companyIds.includes(change.companyId) && account.code !== change.nextCode,
  );
  if (affected.length === 0) return null;
  // Odoo searches move lines over all of self.ids, not only the affected rows.
  const hasMoveLines = change.accounts.some((account) =>
    change.accountIdsWithMoveLines.has(account.id),
  );
  return hasMoveLines ? ACCOUNT_CODE_CHANGE_ERROR : null;
}

/** Odoo `Command.link(id)`, i.e. the `(4, id)` many2many command. */
export type DeTagCommand = readonly [4, number];

/**
 * account_journal.py:10-19 `_prepare_liquidity_account_vals`: for a German
 * company the created liquidity account gets the balance-sheet tag
 * `l10n_de.tag_de_asset_bs_B_IV` linked to its existing tag commands.
 */
export function liquidityAccountTagCommands(input: {
  readonly fiscalCountryCode: string | null;
  readonly tagId: number;
  readonly existingCommands?: readonly DeTagCommand[];
}): readonly DeTagCommand[] {
  if (input.fiscalCountryCode !== 'DE') return [];
  return [...(input.existingCommands ?? []), [4, input.tagId] as const];
}
