import { describe, expect, test } from 'bun:test';

import { KW_ACCOUNTS, KW_COUNTS, KW_PROVENANCE } from '@odoo/addon-l10n-kw';

const byXmlid = (xmlid: string) => {
  const row = KW_ACCOUNTS.find((account) => account.xmlid === xmlid);
  if (!row) throw new Error('missing bundle row ' + xmlid);
  return row;
};

describe('KW account bundle (l10n_kw data/template/account.account-kw.csv)', () => {
  test('pins provenance', () => {
    expect(KW_PROVENANCE).toEqual({
      module: 'l10n_kw',
      template: 'kw',
      odooCommit: '67611077d3ee',
      sources: ['data/template/account.account-kw.csv'],
    });
  });

  test('declared counts match the rows and the CSV', () => {
    // 169 CSV rows: 29 inactive groups + 140 active accounts, 6 reconcilable.
    expect(KW_COUNTS).toEqual({
      accountRows: 169,
      groupRows: 29,
      accounts: 140,
      reconciledAccounts: 6,
    });
    expect(KW_ACCOUNTS).toHaveLength(169);
    expect(KW_ACCOUNTS.filter((row) => !row.active)).toHaveLength(29);
    expect(KW_ACCOUNTS.filter((row) => row.active)).toHaveLength(140);
    expect(KW_ACCOUNTS.filter((row) => row.reconcile === true)).toHaveLength(6);
  });

  test('every xmlid is unique', () => {
    const xmlids = KW_ACCOUNTS.map((row) => row.xmlid);
    expect(new Set(xmlids).size).toBe(xmlids.length);
  });

  test('group rows are the inactive parents and account rows are active', () => {
    for (const row of KW_ACCOUNTS) {
      if (row.xmlid.startsWith('kw_group_')) {
        expect(row.active).toBe(false);
        expect(row.parentXmlid).toBeNull();
      } else {
        expect(row.xmlid.startsWith('kw_account_')).toBe(true);
        expect(row.active).toBe(true);
      }
    }
  });

  test('every parent resolves to a group row', () => {
    const groupXmlids = new Set(
      KW_ACCOUNTS.filter((row) => row.xmlid.startsWith('kw_group_')).map((row) => row.xmlid),
    );
    const parents = KW_ACCOUNTS.flatMap((row) =>
      row.parentXmlid === null ? [] : [row.parentXmlid],
    );
    expect(parents).toHaveLength(138);
    for (const parent of parents) expect(groupXmlids.has(parent)).toBe(true);
    // 29 groups plus the two top-level equity accounts have no parent.
    expect(KW_ACCOUNTS.filter((row) => row.parentXmlid === null)).toHaveLength(31);
  });

  test('active account codes are unique six-digit numbers', () => {
    const active = KW_ACCOUNTS.filter((row) => row.active);
    const codes = active.map((row) => row.code);
    expect(new Set(codes).size).toBe(codes.length);
    for (const code of codes) expect(code).toMatch(/^[0-9]{6}$/);
  });

  test('the four range group codes stay verbatim', () => {
    expect(byXmlid('kw_group_25').code).toBe('500600-500649');
    expect(byXmlid('kw_group_26').code).toBe('500650-500699');
    expect(byXmlid('kw_group_28').code).toBe('500800-500849');
    expect(byXmlid('kw_group_29').code).toBe('500851-500899');
  });

  test('English names are always present, Arabic only where the CSV has it', () => {
    for (const row of KW_ACCOUNTS) expect(row.name.en_US).toBeTruthy();
    expect(KW_ACCOUNTS.filter((row) => row.name.ar !== undefined)).toHaveLength(162);
    // Seven CSV translation cells are empty and fall back to English.
    for (const xmlid of [
      'kw_account_200102',
      'kw_account_200906',
      'kw_account_300100',
      'kw_account_400100',
      'kw_account_400304',
      'kw_account_500200',
      'kw_account_500404',
    ]) {
      expect(byXmlid(xmlid).name.ar).toBeUndefined();
    }
  });

  test('spot-checks rows transcribed from the CSV', () => {
    expect(byXmlid('kw_account_100201')).toEqual({
      xmlid: 'kw_account_100201',
      parentXmlid: 'kw_group_04',
      active: true,
      name: { en_US: 'Accounts Receivable', ar: 'الحسابات المدينة' },
      code: '100201',
      accountType: 'asset_receivable',
      reconcile: true,
    });
    expect(byXmlid('kw_account_200901')).toMatchObject({
      parentXmlid: 'kw_group_16',
      name: { en_US: 'VAT Input', ar: 'مدخلات ضريبة القيمة المضافة' },
      code: '200901',
      accountType: 'asset_current',
      reconcile: false,
    });
    expect(byXmlid('kw_account_300101')).toMatchObject({
      parentXmlid: null,
      code: '300101',
      accountType: 'equity_unaffected',
      reconcile: false,
    });
    expect(byXmlid('kw_account_200102')).toMatchObject({
      name: { en_US: 'Trade Payables' },
      accountType: 'liability_payable',
      reconcile: true,
    });
  });

  test('the six reconcilable rows are the CSV ones', () => {
    expect(KW_ACCOUNTS.filter((row) => row.reconcile === true).map((row) => row.xmlid)).toEqual([
      'kw_account_100201',
      'kw_account_100202',
      'kw_account_200101',
      'kw_account_200102',
      'kw_account_200103',
      'kw_account_200105',
    ]);
  });
});
