// Pure port of Odoo 20 account.journal master-data behavior.
// Recordsets, ORM context, cache and SQL stay in the caller: these functions
// only decide a value or return the constraint message Odoo would raise.
//
// Source: odoo-old/addons/account/models/account_journal.py, with the date
// decision of account.move._get_accounting_date from account_move.py.

import type { AccountType, JournalType } from './types';

// _get_next_journal_default_code prefix map (account_journal.py:900-906).
const JOURNAL_CODE_PREFIX: Readonly<Record<JournalType, string>> = {
  sale: 'INV',
  purchase: 'BILL',
  cash: 'CSH',
  bank: 'BNK',
  credit: 'CCD',
  general: 'MISC',
};

export interface JournalCodeValues {
  readonly code: string | null;
  readonly type: JournalType | null;
  /** Codes already used in the journal's company, plus codes assigned earlier in the batch. */
  readonly existingCodes: readonly string[];
}

/**
 * `_compute_code`: an empty code gets the next free default code for its type
 * and company. Source: account_journal.py:314-324, using
 * `_get_next_journal_default_code` (:899-917). The company-scoped search and
 * the per-company cache are the caller's; pass their contents as
 * `existingCodes`.
 */
export function computeJournalCode(input: JournalCodeValues): string | null {
  if (input.code) {
    return input.code;
  }
  if (input.type == null) {
    return null;
  }
  const base = JOURNAL_CODE_PREFIX[input.type];
  const existing = new Set(input.existingCodes);
  for (let number = 1; number < 100; number += 1) {
    const code = base + String(number);
    if (!existing.has(code)) {
      return code;
    }
  }
  return null;
}

// _compute_default_account_type map (account_journal.py:453-459).
const DEFAULT_ACCOUNT_TYPE: Readonly<Partial<Record<JournalType, string>>> = {
  bank: 'asset_cash',
  cash: 'asset_cash',
  sale: 'income%',
  purchase: 'expense%',
  credit: 'liability_credit_card',
};

/**
 * `_compute_default_account_type`: the account type pattern suggested for the
 * journal's default account. Source: account_journal.py:452-463.
 */
export function computeDefaultAccountType(journalType: JournalType): string {
  return DEFAULT_ACCOUNT_TYPE[journalType] ?? '%';
}

export interface SuspenseAccountValues {
  readonly type: JournalType;
  readonly suspenseAccountId: bigint | null;
  /** `company_id.account_journal_suspense_account_id`. */
  readonly companySuspenseAccountId: bigint | null;
}

/**
 * `_compute_suspense_account_id`: bank, cash and credit journals keep their
 * own suspense account, else fall back to the company's, else none.
 * Source: account_journal.py:511-521.
 */
export function computeSuspenseAccountId(input: SuspenseAccountValues): bigint | null {
  if (input.type !== 'bank' && input.type !== 'cash' && input.type !== 'credit') {
    return null;
  }
  if (input.suspenseAccountId != null) {
    return input.suspenseAccountId;
  }
  return input.companySuspenseAccountId;
}

export interface BankAccountValues {
  readonly companyId: bigint | null;
  readonly partnerId: bigint | null;
}

export interface BankJournalValues {
  readonly type: JournalType;
  readonly companyId: bigint;
  readonly companyName: string;
  /** `company_id.partner_id`. */
  readonly companyPartnerId: bigint | null;
  readonly bankAccount: BankAccountValues | null;
}

/**
 * `_check_bank_account`: a bank journal's bank account belongs to the
 * journal's company and its holder is that company's partner.
 * Source: account_journal.py:600-609.
 */
export function checkBankAccount(journal: BankJournalValues): string | null {
  if (journal.type !== 'bank' || journal.bankAccount == null) {
    return null;
  }
  const bankAccount = journal.bankAccount;
  if (bankAccount.companyId != null && bankAccount.companyId !== journal.companyId) {
    return `The bank account of a bank journal must belong to the same company (${journal.companyName}).`;
  }
  if (bankAccount.partnerId !== journal.companyPartnerId) {
    return `The holder of a journal's bank account must be the company (${journal.companyName}).`;
  }
  return null;
}

export interface JournalCompanyValues {
  readonly id: bigint;
  readonly companyId: bigint;
}

export interface MoveCompanyValues {
  readonly journalId: bigint | null;
  readonly companyId: bigint;
}

export interface JournalCompanyConsistencyInput {
  readonly journals: readonly JournalCompanyValues[];
  readonly moves: readonly MoveCompanyValues[];
  /** res.company id -> parent company id, null at the root. Odoo `parent_path`. */
  readonly companyParentById: ReadonlyMap<bigint, bigint | null>;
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

/**
 * `_check_company_consistency`: a journal's company cannot change while
 * entries exist in another company. Source: account_journal.py:611-618.
 *
 * The `account.move` search is a database query in Odoo; the caller supplies
 * its rows and the company hierarchy for `child_of`.
 */
export function checkJournalCompanyConsistency(
  input: JournalCompanyConsistencyInput,
): string | null {
  for (const journal of input.journals) {
    for (const move of input.moves) {
      if (
        move.journalId === journal.id &&
        !isCompanyOrChild(move.companyId, journal.companyId, input.companyParentById)
      ) {
        return "You can't change the company of your journal since there are some journal entries linked to it.";
      }
    }
  }
  return null;
}

export interface JournalDefaultAccountTypeValues {
  readonly type: JournalType;
  readonly defaultAccountType: AccountType | null;
}

/**
 * `_check_type_default_account_id_type`: a sale or purchase journal's default
 * account is not receivable or payable. Source: account_journal.py:619-624.
 *
 * The ticket names this `_check_default_account` at :619; no method with that
 * name exists in the pinned Odoo 20 source, and this is the check at that line.
 */
export function checkJournalDefaultAccount(
  journal: JournalDefaultAccountTypeValues,
): string | null {
  if (
    (journal.type === 'sale' || journal.type === 'purchase') &&
    (journal.defaultAccountType === 'asset_receivable' ||
      journal.defaultAccountType === 'liability_payable')
  ) {
    return "The type of the journal's default credit/debit account shouldn't be 'receivable' or 'payable'.";
  }
  return null;
}
