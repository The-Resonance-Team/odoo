// Pure port of Odoo 20 account.account master-data behavior.
// Recordsets, ORM context, cache and SQL stay in the caller: these functions
// only decide a value or return the constraint message Odoo would raise.
//
// Source: odoo-old/addons/account/models/account_account.py.

import type { AccountType, JournalType, PaymentType } from './types';

export interface AccountReconcileValues {
  readonly accountType: AccountType;
  readonly reconcile: boolean;
  /** Odoo `code`, used only in the message. */
  readonly code: string | null;
}

/**
 * `_check_reconcile`: a receivable or payable account must be reconcilable.
 * Source: account_account.py:35-38. Odoo raises on the first bad record; the
 * port returns the message for one record and the caller loops.
 */
export function checkAccountReconcile(account: AccountReconcileValues): string | null {
  if (
    (account.accountType === 'asset_receivable' || account.accountType === 'liability_payable') &&
    !account.reconcile
  ) {
    return `You cannot have a receivable/payable account that is not reconcilable. (account code: ${account.code ?? 'False'})`;
  }
  return null;
}

export interface AccountCurrencyValues {
  readonly id: bigint;
  readonly currencyId: bigint | null;
  readonly displayName: string;
}

export interface PaymentMethodLineValues {
  readonly paymentType: PaymentType;
  readonly paymentAccountId: bigint | null;
}

export interface JournalCurrencyValues {
  readonly id: bigint;
  readonly currencyId: bigint | null;
  /** `journal.company_id.currency_id`. */
  readonly companyCurrencyId: bigint;
  readonly defaultAccountId: bigint | null;
  readonly displayName: string;
  readonly paymentMethodLines?: readonly PaymentMethodLineValues[];
}

export interface JournalConsistencyInput {
  /** The accounts being constrained (`self.ids` in Odoo). */
  readonly accounts: readonly AccountCurrencyValues[];
  readonly journals: readonly JournalCurrencyValues[];
}

/**
 * `_check_journal_consistency`: a journal in a foreign currency must use
 * accounts in that same currency, for its default account and for the
 * inbound/outbound payment method accounts.
 * Source: account_account.py:176-247.
 *
 * The port emulates the three UNION ALL branches with SQL NULL semantics: a
 * NULL account currency never differs from the journal currency. Odoo does not
 * order the union, so which violation it reports is unspecified; the port
 * reports the first in journal order, then default account, inbound, outbound.
 */
export function checkAccountJournalConsistency(input: JournalConsistencyInput): string | null {
  const accountById = new Map(input.accounts.map((account) => [account.id, account]));
  // SQL `account.currency_id != journal.currency_id` is NULL, not true, when
  // either side is NULL, and `account.id IN %(accounts)s` restricts the join.
  const foreignAccount = (
    accountId: bigint | null,
    journalCurrencyId: bigint,
  ): AccountCurrencyValues | null => {
    if (accountId == null) {
      return null;
    }
    const account = accountById.get(accountId);
    if (account == null || account.currencyId == null || account.currencyId === journalCurrencyId) {
      return null;
    }
    return account;
  };
  const message = (account: AccountCurrencyValues, journal: JournalCurrencyValues): string =>
    `The foreign currency set on the journal '${journal.displayName}' and the account '${account.displayName}' must be the same.`;

  for (const journal of input.journals) {
    if (journal.currencyId == null || journal.currencyId === journal.companyCurrencyId) {
      continue;
    }
    const defaultAccount = foreignAccount(journal.defaultAccountId, journal.currencyId);
    if (defaultAccount != null) {
      return message(defaultAccount, journal);
    }
    for (const line of journal.paymentMethodLines ?? []) {
      if (line.paymentType !== 'inbound' && line.paymentType !== 'outbound') {
        continue;
      }
      const paymentAccount = foreignAccount(line.paymentAccountId, journal.currencyId);
      if (paymentAccount != null) {
        return message(paymentAccount, journal);
      }
    }
  }
  return null;
}

export interface CompanyHierarchy {
  /** res.company id -> parent company id, null at the root. Odoo `parent_path`. */
  readonly parentById: ReadonlyMap<bigint, bigint | null>;
}

function isCompanyOrChild(
  companyId: bigint,
  ancestorId: bigint,
  parentById: ReadonlyMap<bigint, bigint | null>,
): boolean {
  let current: bigint | null = companyId;
  const visited = new Set<bigint>();
  while (current != null && !visited.has(current)) {
    if (current === ancestorId) {
      return true;
    }
    visited.add(current);
    current = parentById.get(current) ?? null;
  }
  return false;
}

export interface AccountCompanyValues {
  readonly accountType: AccountType;
  readonly companyIds: readonly bigint[];
  readonly displayName: string;
  /** Companies of journal items linked to the account; omitted when not searched. */
  readonly journalItemCompanyIds?: readonly bigint[];
  /** Required only when `journalItemCompanyIds` is supplied. */
  readonly companyHierarchy?: CompanyHierarchy;
}

/**
 * `_check_company_consistency`: an account belongs to at least one company, a
 * Bank & Cash account belongs to one company only, and a company cannot be
 * removed from an account that has journal items in another company.
 * Source: account_account.py:249-268.
 *
 * The journal item search is a database query in Odoo; the caller supplies its
 * result as company ids and the company hierarchy for `child_of`.
 */
export function checkAccountCompanyConsistency(account: AccountCompanyValues): string | null {
  if (account.companyIds.length === 0) {
    return `The following accounts must be assigned to at least one company:\n- ${account.displayName}`;
  }
  if (account.accountType === 'asset_cash' && account.companyIds.length > 1) {
    return 'Bank & Cash accounts cannot be shared between companies.';
  }
  if (account.journalItemCompanyIds != null) {
    if (account.companyHierarchy == null) {
      throw new Error(
        'checkAccountCompanyConsistency needs companyHierarchy with journalItemCompanyIds',
      );
    }
    const { parentById } = account.companyHierarchy;
    for (const itemCompanyId of account.journalItemCompanyIds) {
      const linked = account.companyIds.some((companyId) =>
        isCompanyOrChild(itemCompanyId, companyId, parentById),
      );
      if (!linked) {
        return "You can't unlink this company from this account since there are some journal items linked to it.";
      }
    }
  }
  return null;
}

export interface AccountTypeValues {
  readonly id: bigint;
  readonly accountType: AccountType;
}

export interface JournalDefaultAccountValues {
  readonly type: JournalType;
  readonly defaultAccountId: bigint | null;
}

export interface SalesPurchaseJournalInput {
  readonly accounts: readonly AccountTypeValues[];
  readonly journals: readonly JournalDefaultAccountValues[];
}

/**
 * `_check_account_type_sales_purchase_journal`: a receivable or payable
 * account cannot be the default account of a sale or purchase journal.
 * Source: account_account.py:270-288.
 */
export function checkAccountTypeSalesPurchaseJournal(
  input: SalesPurchaseJournalInput,
): string | null {
  for (const account of input.accounts) {
    if (account.accountType !== 'asset_receivable' && account.accountType !== 'liability_payable') {
      continue;
    }
    for (const journal of input.journals) {
      if (
        (journal.type === 'sale' || journal.type === 'purchase') &&
        journal.defaultAccountId === account.id
      ) {
        return "The account is already in use in a 'sale' or 'purchase' journal. This means that the account's type couldn't be 'receivable' or 'payable'.";
      }
    }
  }
  return null;
}

// ACCOUNT_CODE_REGEX (account_account.py:17).
const ACCOUNT_CODE_REGEX = /^[A-Za-z0-9.-]+$/;

/**
 * `_check_account_code`: a non-empty code only contains letters, digits,
 * dots and dashes. Source: account_account.py:290-297.
 */
export function checkAccountCode(code: string | null): string | null {
  if (code && !ACCOUNT_CODE_REGEX.test(code)) {
    return `The account code can only contain alphanumeric characters, dots, and dashes. (account code: ${code})`;
  }
  return null;
}
