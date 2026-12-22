import { describe, expect, test } from 'bun:test';

import { journalOutstandingAccountPlan } from '../index';

// Odoo 20 source: odoo-old/addons/l10n_latam_check/models/account_journal.py:24-50.
// The accounts 1.1.1.02.003 / 1.1.1.02.004 come from account_chart_template.py:60-78.

describe('account.journal.create outstanding accounts', () => {
  const base = {
    countryCode: 'AR',
    journalType: 'bank',
    companyId: 1n,
    inboundAccounts: [{ companyId: 1n, accountId: 100n }],
    outboundAccounts: [{ companyId: 1n, accountId: 200n }],
  } as const;

  test('fills the missing inbound then outbound payment accounts', () => {
    expect(
      journalOutstandingAccountPlan({
        ...base,
        lines: [
          { id: 10n, direction: 'outbound', paymentAccountId: null },
          { id: 11n, direction: 'inbound', paymentAccountId: null },
          { id: 12n, direction: 'inbound', paymentAccountId: 99n },
        ],
      }),
    ).toEqual([
      { lineId: 11n, accountId: 100n },
      { lineId: 10n, accountId: 200n },
    ]);
  });

  test('the plan includes a False write when the company has no account', () => {
    expect(
      journalOutstandingAccountPlan({
        ...base,
        inboundAccounts: [],
        lines: [{ id: 11n, direction: 'inbound', paymentAccountId: null }],
      }),
    ).toEqual([{ lineId: 11n, accountId: null }]);
  });

  test('only Argentine bank or cash journals are touched', () => {
    const lines = [{ id: 11n, direction: 'inbound' as const, paymentAccountId: null }];
    expect(journalOutstandingAccountPlan({ ...base, countryCode: 'VN', lines })).toEqual([]);
    expect(journalOutstandingAccountPlan({ ...base, journalType: 'sale', lines })).toEqual([]);
    expect(journalOutstandingAccountPlan({ ...base, journalType: 'cash', lines })).toEqual([
      { lineId: 11n, accountId: 100n },
    ]);
  });
});
