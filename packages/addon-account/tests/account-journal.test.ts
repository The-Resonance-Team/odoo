import { describe, expect, test } from 'bun:test';

import {
  checkBankAccount,
  checkJournalCompanyConsistency,
  checkJournalDefaultAccount,
  computeDefaultAccountType,
  computeJournalCode,
  computeSuspenseAccountId,
} from '../index';
import type { JournalType } from '../index';

// Odoo 20 source: odoo-old/addons/account/models/account_journal.py.

describe('computeJournalCode (_compute_code, :314-324 with _get_next_journal_default_code :899-917)', () => {
  test('an existing code is kept', () => {
    expect(computeJournalCode({ code: 'MISC', type: 'general', existingCodes: [] })).toBe('MISC');
  });

  test('an empty code gets the next free default code', () => {
    expect(computeJournalCode({ code: null, type: 'sale', existingCodes: ['INV1'] })).toBe('INV2');
    expect(
      computeJournalCode({ code: null, type: 'sale', existingCodes: ['INV1', 'INV2', 'INV4'] }),
    ).toBe('INV3');
  });

  test('the prefix depends on the journal type', () => {
    const prefixes: Record<JournalType, string> = {
      sale: 'INV',
      purchase: 'BILL',
      cash: 'CSH',
      bank: 'BNK',
      credit: 'CCD',
      general: 'MISC',
    };
    for (const [type, prefix] of Object.entries(prefixes) as [JournalType, string][]) {
      expect(computeJournalCode({ code: null, type, existingCodes: [] })).toBe(prefix + '1');
    }
  });

  test('no type and no free code give no code', () => {
    expect(computeJournalCode({ code: null, type: null, existingCodes: [] })).toBeNull();
    const all = Array.from({ length: 99 }, (_, index) => 'CSH' + String(index + 1));
    expect(computeJournalCode({ code: null, type: 'cash', existingCodes: all })).toBeNull();
  });
});

describe('computeDefaultAccountType (_compute_default_account_type, :452-463)', () => {
  test('the journal type map', () => {
    expect(computeDefaultAccountType('bank')).toBe('asset_cash');
    expect(computeDefaultAccountType('cash')).toBe('asset_cash');
    expect(computeDefaultAccountType('sale')).toBe('income%');
    expect(computeDefaultAccountType('purchase')).toBe('expense%');
    expect(computeDefaultAccountType('credit')).toBe('liability_credit_card');
  });

  test('general journals have no restriction', () => {
    expect(computeDefaultAccountType('general')).toBe('%');
  });
});

describe('computeSuspenseAccountId (_compute_suspense_account_id, :511-521)', () => {
  test('non bank/cash/credit journals have no suspense account', () => {
    for (const type of ['sale', 'purchase', 'general'] as JournalType[]) {
      expect(
        computeSuspenseAccountId({ type, suspenseAccountId: 1n, companySuspenseAccountId: 2n }),
      ).toBeNull();
    }
  });

  test('the journal account wins, then the company account', () => {
    expect(
      computeSuspenseAccountId({
        type: 'bank',
        suspenseAccountId: 1n,
        companySuspenseAccountId: 2n,
      }),
    ).toBe(1n);
    expect(
      computeSuspenseAccountId({
        type: 'cash',
        suspenseAccountId: null,
        companySuspenseAccountId: 2n,
      }),
    ).toBe(2n);
    expect(
      computeSuspenseAccountId({
        type: 'credit',
        suspenseAccountId: null,
        companySuspenseAccountId: null,
      }),
    ).toBeNull();
  });
});

describe('checkBankAccount (_check_bank_account, :600-609)', () => {
  const journal = {
    type: 'bank' as const,
    companyId: 1n,
    companyName: 'Company',
    companyPartnerId: 9n,
    bankAccount: { companyId: 1n, partnerId: 9n },
  };

  test('a matching bank account passes', () => {
    expect(checkBankAccount(journal)).toBeNull();
  });

  test('non-bank journals and journals without a bank account are not checked', () => {
    expect(checkBankAccount({ ...journal, type: 'sale' })).toBeNull();
    expect(checkBankAccount({ ...journal, bankAccount: null })).toBeNull();
  });

  test('the bank account must belong to the journal company', () => {
    expect(checkBankAccount({ ...journal, bankAccount: { companyId: 2n, partnerId: 9n } })).toBe(
      'The bank account of a bank journal must belong to the same company (Company).',
    );
  });

  test('the bank account holder must be the company partner', () => {
    expect(checkBankAccount({ ...journal, bankAccount: { companyId: 1n, partnerId: 8n } })).toBe(
      "The holder of a journal's bank account must be the company (Company).",
    );
  });

  test('a bank account without a company only checks the holder', () => {
    expect(
      checkBankAccount({ ...journal, bankAccount: { companyId: null, partnerId: 9n } }),
    ).toBeNull();
  });
});

describe('checkJournalCompanyConsistency (_check_company_consistency, :611-618)', () => {
  const companyParentById = new Map<bigint, bigint | null>([
    [1n, null],
    [2n, 1n],
  ]);

  // Odoo test_changing_journal_company (test_account_journal.py:69-80): the
  // journal moves to company 2 while a move stays in company 1, which is the
  // parent of company 2, not a child of it.
  test('a move in another company blocks the journal company change', () => {
    expect(
      checkJournalCompanyConsistency({
        journals: [{ id: 10n, companyId: 2n }],
        moves: [{ journalId: 10n, companyId: 1n }],
        companyParentById,
      }),
    ).toBe(
      "You can't change the company of your journal since there are some journal entries linked to it.",
    );
  });

  test('a move in a child company is linked', () => {
    expect(
      checkJournalCompanyConsistency({
        journals: [{ id: 10n, companyId: 1n }],
        moves: [{ journalId: 10n, companyId: 2n }],
        companyParentById,
      }),
    ).toBeNull();
  });

  test('moves of other journals and the same company pass', () => {
    expect(
      checkJournalCompanyConsistency({
        journals: [{ id: 10n, companyId: 1n }],
        moves: [
          { journalId: 11n, companyId: 3n },
          { journalId: 10n, companyId: 1n },
        ],
        companyParentById,
      }),
    ).toBeNull();
  });
});

describe('checkJournalDefaultAccount (_check_type_default_account_id_type, :620-624)', () => {
  test('sale and purchase journals cannot default to receivable or payable', () => {
    expect(
      checkJournalDefaultAccount({ type: 'sale', defaultAccountType: 'asset_receivable' }),
    ).toBe(
      "The type of the journal's default credit/debit account shouldn't be 'receivable' or 'payable'.",
    );
    expect(
      checkJournalDefaultAccount({ type: 'purchase', defaultAccountType: 'liability_payable' }),
    ).not.toBeNull();
  });

  test('other types, other account types and no default account pass', () => {
    expect(checkJournalDefaultAccount({ type: 'sale', defaultAccountType: 'income' })).toBeNull();
    expect(
      checkJournalDefaultAccount({ type: 'general', defaultAccountType: 'asset_receivable' }),
    ).toBeNull();
    expect(checkJournalDefaultAccount({ type: 'sale', defaultAccountType: null })).toBeNull();
  });
});
