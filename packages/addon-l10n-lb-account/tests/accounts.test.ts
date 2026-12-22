import { describe, expect, test } from 'bun:test';

import {
  LbLocalizationError,
  lbAccountAncestors,
  lbAccountByCode,
  lbAccountByXmlid,
  lbAccountChildren,
} from '@odoo/addon-l10n-lb-account';

describe('account lookups (account.account-lb.csv)', () => {
  test('finds an account by xmlid and by code', () => {
    expect(lbAccountByXmlid('lb_account_413004')).toMatchObject({
      code: '413004',
      accountType: 'asset_receivable',
      reconcile: true,
      parentXmlid: 'lb_group_42',
    });
    expect(lbAccountByCode('413004')?.xmlid).toBe('lb_account_413004');
  });

  test('unknown xmlid and code return null', () => {
    expect(lbAccountByXmlid('lb_account_missing')).toBeNull();
    expect(lbAccountByCode('999999')).toBeNull();
  });

  test('children of a group are the accounts whose parent it is', () => {
    const children = lbAccountChildren('lb_group_42');
    expect(children.length).toBeGreaterThan(0);
    expect(children.every((row) => row.parentXmlid === 'lb_group_42')).toBe(true);
    expect(children.some((row) => row.xmlid === 'lb_account_413003')).toBe(true);
    expect(lbAccountChildren('lb_account_413003')).toEqual([]);
  });

  test('ancestors walk the parent chain nearest first', () => {
    expect(lbAccountAncestors('lb_account_413004').map((row) => row.xmlid)).toEqual([
      'lb_group_42',
    ]);
    expect(lbAccountAncestors('lb_group_42')).toEqual([]);
  });

  test('unknown xmlid throws a typed error', () => {
    expect(() => lbAccountAncestors('lb_account_missing')).toThrow(LbLocalizationError);
  });
});
