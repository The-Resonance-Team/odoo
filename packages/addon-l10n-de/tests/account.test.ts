import { describe, expect, test } from 'bun:test';

import {
  ACCOUNT_CODE_CHANGE_ERROR,
  accountCodeChangeError,
  liquidityAccountTagCommands,
  type AccountCodeChange,
} from '@odoo/addon-l10n-de';

const change = (overrides: Partial<AccountCodeChange> = {}): AccountCodeChange => ({
  companyId: 1,
  fiscalCountryCode: 'DE',
  nextCode: '1001',
  accounts: [{ id: 10, code: '1000', companyIds: [1] }],
  accountIdsWithMoveLines: new Set([10]),
  ...overrides,
});

describe('accountCodeChangeError (l10n_de account_account.py:4-20)', () => {
  test('refuses a German code change when the account has move lines', () => {
    expect(accountCodeChangeError(change())).toBe(ACCOUNT_CODE_CHANGE_ERROR);
  });

  test('allows it without move lines', () => {
    expect(accountCodeChangeError(change({ accountIdsWithMoveLines: new Set() }))).toBeNull();
  });

  test('allows it outside Germany', () => {
    expect(accountCodeChangeError(change({ fiscalCountryCode: 'AT' }))).toBeNull();
  });

  test('ignores an unchanged code', () => {
    expect(accountCodeChangeError(change({ nextCode: '1000' }))).toBeNull();
  });

  test('ignores accounts of another company', () => {
    expect(accountCodeChangeError(change({ companyId: 2 }))).toBeNull();
  });

  test('the move-line search covers all accounts, not only affected rows', () => {
    const input = change({
      accounts: [
        { id: 10, code: '1000', companyIds: [2] },
        { id: 11, code: '2000', companyIds: [1] },
      ],
      accountIdsWithMoveLines: new Set([10]),
    });
    expect(accountCodeChangeError(input)).toBe(ACCOUNT_CODE_CHANGE_ERROR);
  });
});

describe('liquidityAccountTagCommands (l10n_de account_journal.py:8-19)', () => {
  test('links the balance-sheet tag for a German company', () => {
    expect(liquidityAccountTagCommands({ fiscalCountryCode: 'DE', tagId: 42 })).toEqual([[4, 42]]);
  });

  test('keeps existing commands and appends the link', () => {
    expect(
      liquidityAccountTagCommands({
        fiscalCountryCode: 'DE',
        tagId: 42,
        existingCommands: [[4, 7]],
      }),
    ).toEqual([
      [4, 7],
      [4, 42],
    ]);
  });

  test('does nothing outside Germany', () => {
    expect(liquidityAccountTagCommands({ fiscalCountryCode: 'AT', tagId: 42 })).toEqual([]);
    expect(liquidityAccountTagCommands({ fiscalCountryCode: null, tagId: 42 })).toEqual([]);
  });
});
