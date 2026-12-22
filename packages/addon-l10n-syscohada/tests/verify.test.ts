import { describe, expect, test } from 'bun:test';

import {
  SYSCOHADA_ACCOUNTS,
  SYSCEBNL_ACCOUNTS,
  SYSCEBNL_ACCOUNT_GROUPS,
  verifyChartData,
  type AccountDefinition,
} from '@odoo/addon-l10n-syscohada';

const row = (xmlid: string, code: string, accountType = 'asset_current'): AccountDefinition => ({
  xmlid,
  code,
  accountType,
  name: { en_US: xmlid },
  reconcile: false,
  nonTrade: null,
});

describe('verifyChartData', () => {
  test('the shipped bundles have no issues', () => {
    expect(
      verifyChartData({
        accounts: SYSCOHADA_ACCOUNTS,
        accountGroups: [],
        codeDigits: 6,
      }),
    ).toEqual([]);
    expect(
      verifyChartData({
        accounts: SYSCEBNL_ACCOUNTS,
        accountGroups: SYSCEBNL_ACCOUNT_GROUPS,
        codeDigits: 6,
      }),
    ).toEqual([]);
  });

  test('reports duplicate xmlids and codes', () => {
    const issues = verifyChartData({
      accounts: [row('a', '41'), row('a', '41')],
      codeDigits: 6,
    });
    expect(issues.map((issue) => issue.code)).toEqual([
      'duplicate_account_xmlid',
      'duplicate_account_code',
      'duplicate_padded_account_code',
    ]);
  });

  test('reports a code_digits padding collision', () => {
    const issues = verifyChartData({
      accounts: [row('a', '41'), row('b', '410')],
      codeDigits: 6,
    });
    expect(issues).toEqual([
      {
        code: 'duplicate_padded_account_code',
        detail: '410000: a, b',
      },
    ]);
  });

  test('reports missing names, types and group data', () => {
    const nameless: AccountDefinition = { ...row('a', '41'), name: { en_US: '' } };
    const typeless: AccountDefinition = { ...row('b', '42'), accountType: '' };
    const issues = verifyChartData({
      accounts: [nameless, typeless],
      accountGroups: [
        { xmlid: 'g', codePrefixStart: '', codePrefixEnd: null, name: { en_US: 'g' } },
        { xmlid: 'g', codePrefixStart: '1', codePrefixEnd: null, name: { en_US: 'g' } },
      ],
      codeDigits: 6,
    });
    expect(issues.map((issue) => issue.code)).toEqual([
      'missing_account_name',
      'missing_account_type',
      'empty_group_prefix',
      'duplicate_group_xmlid',
    ]);
  });
});
