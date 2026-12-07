import { describe, expect, test } from 'bun:test';

import {
  checkAccountCompanyConsistency,
  checkAccountJournalConsistency,
  checkAccountReconcile,
  checkAccountTypeSalesPurchaseJournal,
} from '../index';
import type { AccountCurrencyValues, AccountType, JournalCurrencyValues } from '../index';

// Odoo 20 source: odoo-old/addons/account/models/account_account.py.

describe('checkAccountReconcile (_check_reconcile, :35-38)', () => {
  test('a receivable account that is not reconcilable is rejected', () => {
    expect(
      checkAccountReconcile({ accountType: 'asset_receivable', reconcile: false, code: '121000' }),
    ).toBe(
      'You cannot have a receivable/payable account that is not reconcilable. (account code: 121000)',
    );
  });

  test('a payable account that is not reconcilable is rejected', () => {
    expect(
      checkAccountReconcile({ accountType: 'liability_payable', reconcile: false, code: '401000' }),
    ).toContain('(account code: 401000)');
  });

  test('reconcilable receivable and payable accounts pass', () => {
    expect(
      checkAccountReconcile({ accountType: 'asset_receivable', reconcile: true, code: 'A' }),
    ).toBeNull();
    expect(
      checkAccountReconcile({ accountType: 'liability_payable', reconcile: true, code: 'B' }),
    ).toBeNull();
  });

  test('every other account type may be non-reconcilable', () => {
    for (const accountType of [
      'asset_current',
      'income',
      'expense',
      'off_balance',
    ] as AccountType[]) {
      expect(checkAccountReconcile({ accountType, reconcile: false, code: 'C' })).toBeNull();
    }
  });

  test('a missing code prints Odoo False', () => {
    expect(
      checkAccountReconcile({ accountType: 'asset_receivable', reconcile: false, code: null }),
    ).toContain('(account code: False)');
  });
});

const companyCurrency = 1n;
const foreignCurrency = 2n;
const thirdCurrency = 3n;

function account(
  id: bigint,
  currencyId: bigint | null,
  displayName = `account ${id}`,
): AccountCurrencyValues {
  return { id, currencyId, displayName };
}

function journal(overrides: Partial<JournalCurrencyValues> = {}): JournalCurrencyValues {
  return {
    id: 10n,
    currencyId: foreignCurrency,
    companyCurrencyId: companyCurrency,
    defaultAccountId: null,
    displayName: 'Bank',
    ...overrides,
  };
}

describe('checkAccountJournalConsistency (_check_journal_consistency, :176-247)', () => {
  // Odoo test_constraint_currency_consistency_with_accounts
  // (test_account_journal.py:26-35): a bank journal in EUR with an account in
  // the company currency raises ValidationError.
  test('a foreign-currency journal with a default account in another currency is rejected', () => {
    expect(
      checkAccountJournalConsistency({
        accounts: [account(1n, companyCurrency, 'Debit')],
        journals: [journal({ defaultAccountId: 1n })],
      }),
    ).toBe(
      "The foreign currency set on the journal 'Bank' and the account 'Debit' must be the same.",
    );
  });

  test('the default account in the journal currency passes', () => {
    expect(
      checkAccountJournalConsistency({
        accounts: [account(1n, foreignCurrency)],
        journals: [journal({ defaultAccountId: 1n })],
      }),
    ).toBeNull();
  });

  test('a journal in the company currency is not checked', () => {
    expect(
      checkAccountJournalConsistency({
        accounts: [account(1n, thirdCurrency)],
        journals: [journal({ currencyId: companyCurrency, defaultAccountId: 1n })],
      }),
    ).toBeNull();
    expect(
      checkAccountJournalConsistency({
        accounts: [account(1n, thirdCurrency)],
        journals: [journal({ currencyId: null, defaultAccountId: 1n })],
      }),
    ).toBeNull();
  });

  test('a NULL account currency never differs, as in SQL', () => {
    expect(
      checkAccountJournalConsistency({
        accounts: [account(1n, null)],
        journals: [journal({ defaultAccountId: 1n })],
      }),
    ).toBeNull();
  });

  test('an account outside the constrained set is ignored', () => {
    expect(
      checkAccountJournalConsistency({
        accounts: [],
        journals: [journal({ defaultAccountId: 1n })],
      }),
    ).toBeNull();
  });

  test('inbound and outbound payment method accounts are checked', () => {
    const accounts = [
      account(2n, companyCurrency, 'Inbound'),
      account(3n, companyCurrency, 'Outbound'),
    ];
    expect(
      checkAccountJournalConsistency({
        accounts,
        journals: [
          journal({
            paymentMethodLines: [{ paymentType: 'inbound', paymentAccountId: 2n }],
          }),
        ],
      }),
    ).toContain("account 'Inbound'");
    expect(
      checkAccountJournalConsistency({
        accounts,
        journals: [
          journal({
            paymentMethodLines: [{ paymentType: 'outbound', paymentAccountId: 3n }],
          }),
        ],
      }),
    ).toContain("account 'Outbound'");
  });

  test('a payment method account in the journal currency passes', () => {
    expect(
      checkAccountJournalConsistency({
        accounts: [account(2n, foreignCurrency)],
        journals: [
          journal({ paymentMethodLines: [{ paymentType: 'inbound', paymentAccountId: 2n }] }),
        ],
      }),
    ).toBeNull();
  });
});

describe('checkAccountCompanyConsistency (_check_company_consistency, :249-268)', () => {
  const hierarchy = {
    parentById: new Map<bigint, bigint | null>([
      [1n, null],
      [2n, 1n],
    ]),
  };

  test('an account with no company is rejected', () => {
    expect(
      checkAccountCompanyConsistency({
        accountType: 'income',
        companyIds: [],
        displayName: 'No company',
      }),
    ).toBe('The following accounts must be assigned to at least one company:\n- No company');
  });

  test('a Bank & Cash account cannot be shared between companies', () => {
    expect(
      checkAccountCompanyConsistency({
        accountType: 'asset_cash',
        companyIds: [1n, 2n],
        displayName: 'Cash',
      }),
    ).toBe('Bank & Cash accounts cannot be shared between companies.');
    expect(
      checkAccountCompanyConsistency({
        accountType: 'asset_cash',
        companyIds: [1n],
        displayName: 'Cash',
      }),
    ).toBeNull();
  });

  test('other account types may be shared', () => {
    expect(
      checkAccountCompanyConsistency({
        accountType: 'income',
        companyIds: [1n, 2n],
        displayName: 'Income',
      }),
    ).toBeNull();
  });

  test('a journal item in a company outside the account companies is rejected', () => {
    expect(
      checkAccountCompanyConsistency({
        accountType: 'income',
        companyIds: [1n],
        displayName: 'Income',
        journalItemCompanyIds: [2n, 3n],
        companyHierarchy: hierarchy,
      }),
    ).toBe(
      "You can't unlink this company from this account since there are some journal items linked to it.",
    );
  });

  test('a journal item in a child company is linked', () => {
    expect(
      checkAccountCompanyConsistency({
        accountType: 'income',
        companyIds: [1n],
        displayName: 'Income',
        journalItemCompanyIds: [2n],
        companyHierarchy: hierarchy,
      }),
    ).toBeNull();
  });
});

describe('checkAccountTypeSalesPurchaseJournal (_check_account_type_sales_purchase_journal, :270-288)', () => {
  const receivable = { id: 1n, accountType: 'asset_receivable' as const };
  const payable = { id: 2n, accountType: 'liability_payable' as const };
  const income = { id: 3n, accountType: 'income' as const };

  test('a receivable default account on a sale journal is rejected', () => {
    expect(
      checkAccountTypeSalesPurchaseJournal({
        accounts: [receivable],
        journals: [{ type: 'sale', defaultAccountId: 1n }],
      }),
    ).toContain("already in use in a 'sale' or 'purchase' journal");
  });

  test('a payable default account on a purchase journal is rejected', () => {
    expect(
      checkAccountTypeSalesPurchaseJournal({
        accounts: [payable],
        journals: [{ type: 'purchase', defaultAccountId: 2n }],
      }),
    ).not.toBeNull();
  });

  test('other journal types and account types pass', () => {
    expect(
      checkAccountTypeSalesPurchaseJournal({
        accounts: [receivable],
        journals: [{ type: 'general', defaultAccountId: 1n }],
      }),
    ).toBeNull();
    expect(
      checkAccountTypeSalesPurchaseJournal({
        accounts: [income],
        journals: [{ type: 'sale', defaultAccountId: 3n }],
      }),
    ).toBeNull();
    expect(
      checkAccountTypeSalesPurchaseJournal({
        accounts: [receivable],
        journals: [{ type: 'sale', defaultAccountId: 9n }],
      }),
    ).toBeNull();
  });
});
