import { describe, expect, test } from 'bun:test';

import {
  MZ_ACCOUNTS,
  MzDataError,
  mzAccountAncestors,
  mzAccountCode,
  mzTaxAccountClosure,
} from '@odoo/addon-l10n-mz';

describe('mzAccountCode (code_digits 7)', () => {
  test('pads active codes on the right with zeros', () => {
    expect(mzAccountCode('211')).toBe('2110000');
    expect(mzAccountCode('85')).toBe('8500000');
    expect(mzAccountCode('632331')).toBe('6323310');
    expect(mzAccountCode('44331')).toBe('4433100');
  });

  test('leaves inactive parent codes and longer codes alone', () => {
    expect(mzAccountCode('44', false)).toBe('44');
    expect(mzAccountCode('12345678')).toBe('12345678');
  });

  test('follows the requested width', () => {
    expect(mzAccountCode('211', true, '5')).toBe('21100');
  });

  test('every leaf account code fits the 7-digit plan, without collisions', () => {
    const codes = MZ_ACCOUNTS.filter((account) => account.active !== false).map((account) =>
      mzAccountCode(account.code),
    );
    for (const code of codes) expect(code.length).toBeLessThanOrEqual(7);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('mzAccountAncestors', () => {
  test('walks the parent chain nearest first', () => {
    expect(mzAccountAncestors('l10n_mz_account_44321')).toEqual([
      'l10n_mz_account_group_4432',
      'l10n_mz_account_group_443',
      'l10n_mz_account_group_44',
      'l10n_mz_account_group_4',
    ]);
  });

  test('a root group has no ancestors', () => {
    expect(mzAccountAncestors('l10n_mz_account_group_4')).toEqual([]);
  });

  test('an unknown xmlid is a typed error', () => {
    expect(() => mzAccountAncestors('l10n_mz_account_missing')).toThrow(MzDataError);
  });
});

describe('mzTaxAccountClosure', () => {
  const closure = mzTaxAccountClosure();

  test('contains the repartition accounts and their ancestors parents-first', () => {
    expect(closure.map((row) => row.xmlid)).toEqual([
      'l10n_mz_account_group_4',
      'l10n_mz_account_group_44',
      'l10n_mz_account_group_443',
      'l10n_mz_account_group_4433',
      'l10n_mz_account_44331',
      'l10n_mz_account_group_4432',
      'l10n_mz_account_44322',
      'l10n_mz_account_44321',
      'l10n_mz_account_44323',
    ]);
  });

  test('never lists a child before its parent', () => {
    const seen = new Set<string>();
    for (const row of closure) {
      if (row.parentXmlid) expect(seen.has(row.parentXmlid)).toBe(true);
      seen.add(row.xmlid);
    }
  });
});
