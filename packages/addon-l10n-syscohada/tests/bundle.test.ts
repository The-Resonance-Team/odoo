import { describe, expect, test } from 'bun:test';

import {
  SYSCOHADA_ACCOUNTS,
  SYSCEBNL_ACCOUNTS,
  SYSCEBNL_ACCOUNT_GROUPS,
  type AccountDefinition,
} from '@odoo/addon-l10n-syscohada';

const countBy = (rows: readonly AccountDefinition[], key: (row: AccountDefinition) => string) =>
  rows.reduce<Record<string, number>>((counts, row) => {
    const value = key(row);
    counts[value] = (counts[value] ?? 0) + 1;
    return counts;
  }, {});

describe('OHADA chart bundle fidelity (pinned odoo-old 67611077d3ee)', () => {
  test('counts: 1134 syscohada accounts, 453 syscebnl accounts, 91 groups', () => {
    expect(SYSCOHADA_ACCOUNTS).toHaveLength(1134);
    expect(SYSCEBNL_ACCOUNTS).toHaveLength(453);
    expect(SYSCEBNL_ACCOUNT_GROUPS).toHaveLength(91);
  });

  test('syscohada account types match account.account-syscohada.csv', () => {
    expect(countBy(SYSCOHADA_ACCOUNTS, (row) => row.accountType)).toEqual({
      asset_cash: 1,
      asset_current: 149,
      asset_fixed: 245,
      asset_receivable: 40,
      equity: 59,
      expense: 239,
      income: 121,
      liability_current: 191,
      liability_payable: 17,
      off_balance: 72,
    });
  });

  test('syscebnl account types match account.account-syscebnl.csv', () => {
    expect(countBy(SYSCEBNL_ACCOUNTS, (row) => row.accountType)).toEqual({
      asset_cash: 25,
      asset_current: 91,
      asset_fixed: 70,
      asset_non_current: 39,
      asset_receivable: 8,
      equity: 26,
      equity_unaffected: 1,
      expense: 79,
      expense_direct_cost: 3,
      income: 5,
      income_other: 56,
      liability_current: 18,
      liability_non_current: 12,
      liability_payable: 5,
      off_balance: 15,
    });
  });

  test('reconcile and non_trade booleans keep the CSV values', () => {
    expect(SYSCOHADA_ACCOUNTS.filter((row) => row.reconcile)).toHaveLength(57);
    expect(SYSCEBNL_ACCOUNTS.filter((row) => row.reconcile)).toHaveLength(13);
    expect(SYSCOHADA_ACCOUNTS.filter((row) => row.nonTrade === true)).toHaveLength(2);
    expect(SYSCEBNL_ACCOUNTS.filter((row) => row.nonTrade === true)).toHaveLength(2);
    // An empty non_trade cell is dropped by _parse_csv, so the Odoo default (false) applies.
    expect(SYSCOHADA_ACCOUNTS.filter((row) => row.nonTrade === null)).toHaveLength(1132);
    expect(SYSCEBNL_ACCOUNTS.filter((row) => row.nonTrade === null)).toHaveLength(451);
  });

  test('name@fr is the French translation; the 5 empty syscohada cells stay absent', () => {
    const missingFr = SYSCOHADA_ACCOUNTS.filter((row) => row.name.fr_FR === undefined).map(
      (row) => row.xmlid,
    );
    expect(missingFr.sort()).toEqual(['pcg_109', 'pcg_465', 'pcg_6351', 'pcg_6772', 'pcg_751']);
    expect(SYSCEBNL_ACCOUNTS.every((row) => row.name.fr_FR !== undefined)).toBe(true);
    expect(SYSCEBNL_ACCOUNT_GROUPS.every((row) => row.name.fr_FR !== undefined)).toBe(true);
  });

  test('spot values are transcribed from the CSV', () => {
    expect(SYSCOHADA_ACCOUNTS[0]).toEqual({
      xmlid: 'pcg_1011',
      name: { en_US: 'Uncalled committed capital', fr_FR: 'Capital engagé non appelé' },
      code: '1011',
      accountType: 'equity',
      reconcile: false,
      nonTrade: null,
    });
    expect(SYSCOHADA_ACCOUNTS.find((row) => row.xmlid === 'pcg_4111')).toMatchObject({
      code: '4111',
      name: { en_US: 'Customers', fr_FR: 'Clients' },
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(SYSCOHADA_ACCOUNTS.at(-1)?.xmlid).toBe('pcg_99');
    expect(SYSCEBNL_ACCOUNTS.at(-1)?.xmlid).toBe('syscebnl_99');
    expect(SYSCEBNL_ACCOUNT_GROUPS[0]).toEqual({
      xmlid: 'syscebnl_group_1',
      codePrefixStart: '1',
      codePrefixEnd: null,
      name: {
        en_US: 'Sustainable resources accounts',
        fr_FR: 'Comptes de ressources durables',
      },
    });
    expect(SYSCEBNL_ACCOUNT_GROUPS.at(-1)?.xmlid).toBe('syscebnl_group_99');
  });

  test('xmlids and raw codes are unique and every code is numeric', () => {
    for (const rows of [SYSCOHADA_ACCOUNTS, SYSCEBNL_ACCOUNTS] as const) {
      expect(new Set(rows.map((row) => row.xmlid)).size).toBe(rows.length);
      expect(new Set(rows.map((row) => row.code)).size).toBe(rows.length);
      expect(rows.every((row) => /^[0-9]+$/.test(row.code))).toBe(true);
    }
    expect(new Set(SYSCEBNL_ACCOUNT_GROUPS.map((row) => row.xmlid)).size).toBe(91);
  });
});
