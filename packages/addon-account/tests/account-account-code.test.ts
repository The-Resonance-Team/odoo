import { describe, expect, test } from 'bun:test';

import {
  checkAccountCode,
  computeAccountCode,
  computeParentIds,
  computePlaceholderCode,
  inverseAccountCode,
} from '../index';

// Odoo 20 source: odoo-old/addons/account/models/account_account.py.

describe('computeAccountCode / inverseAccountCode (_compute_code :316-320, _inverse_code :325-336)', () => {
  test('the active company root code is read from code_store', () => {
    expect(
      computeAccountCode({ codeStore: { '1': '101000', '2': '201000' }, companyRootId: 2n }),
    ).toBe('201000');
  });

  test('a missing key or a missing store is Odoo False', () => {
    expect(computeAccountCode({ codeStore: { '1': '101000' }, companyRootId: 9n })).toBeNull();
    expect(computeAccountCode({ codeStore: null, companyRootId: 1n })).toBeNull();
  });

  test('inverse stores the code under the root company and keeps other companies', () => {
    const store = inverseAccountCode({
      codeStore: { '2': '201000' },
      companyRootId: 1n,
      code: '101000',
    });
    expect(store).toEqual({ '1': '101000', '2': '201000' });
  });

  test('inverse can clear a code', () => {
    const store = inverseAccountCode({
      codeStore: { '1': '101000' },
      companyRootId: 1n,
      code: null,
    });
    expect(store).toEqual({ '1': null });
  });

  test('compute reads back what inverse wrote', () => {
    const store = inverseAccountCode({ codeStore: null, companyRootId: 7n, code: '700' });
    expect(computeAccountCode({ codeStore: store, companyRootId: 7n })).toBe('700');
  });
});

describe('computePlaceholderCode (_compute_placeholder_code, :339-348)', () => {
  // Odoo test_placeholder_code (test_account_account.py:512-551): the account
  // belongs to company_2, which the user may access, and has code 180001
  // there, so the display code is '180001 (company_2)'.
  const companies = [
    { id: 1n, name: 'company_1', code: '100000' },
    { id: 2n, name: 'company_2', code: '180001' },
    { id: 3n, name: 'company_3', code: null },
  ];

  test('a set code is the placeholder itself', () => {
    expect(
      computePlaceholderCode({
        code: '180001',
        companyIds: [2n],
        authorizedCompanyIds: [2n],
        companies,
      }),
    ).toBe('180001');
  });

  test('an unset code shows the code of the first authorized company', () => {
    expect(
      computePlaceholderCode({
        code: null,
        companyIds: [2n],
        authorizedCompanyIds: [1n, 2n],
        companies,
      }),
    ).toBe('180001 (company_2)');
  });

  test('companies are sorted by id', () => {
    expect(
      computePlaceholderCode({
        code: null,
        companyIds: [1n, 2n],
        authorizedCompanyIds: [2n, 1n],
        companies,
      }),
    ).toBe('100000 (company_1)');
  });

  test('a company the user cannot access is skipped', () => {
    // test_placeholder_code: user_2 cannot access company 2.
    expect(
      computePlaceholderCode({
        code: null,
        companyIds: [2n],
        authorizedCompanyIds: [1n],
        companies,
      }),
    ).toBeNull();
  });

  test('no code in the first company gives no placeholder', () => {
    expect(
      computePlaceholderCode({
        code: null,
        companyIds: [3n],
        authorizedCompanyIds: [3n],
        companies,
      }),
    ).toBeNull();
  });
});

describe('computeParentIds (_compute_parent_ids, :407-410)', () => {
  test('the parent path is split into ancestor ids', () => {
    expect(computeParentIds('1/2/3/')).toEqual([1n, 2n, 3n]);
  });

  test('a root record has one ancestor', () => {
    expect(computeParentIds('5/')).toEqual([5n]);
    expect(computeParentIds('10/')).toEqual([10n]);
  });

  test('an empty or missing path has no ancestors', () => {
    expect(computeParentIds('')).toEqual([]);
    expect(computeParentIds(null)).toEqual([]);
  });

  test('ids keep their numeric order, not their text order', () => {
    expect(computeParentIds('9/10/100/')).toEqual([9n, 10n, 100n]);
  });
});

describe('checkAccountCode (_check_account_code, :290-297)', () => {
  test('letters, digits, dots and dashes are accepted', () => {
    for (const code of ['101', '101.001', 'A-1', 'a.b-c.9']) {
      expect(checkAccountCode(code)).toBeNull();
    }
  });

  test('empty and missing codes pass, because Odoo checks truthiness first', () => {
    expect(checkAccountCode('')).toBeNull();
    expect(checkAccountCode(null)).toBeNull();
  });

  test('spaces, underscores, slashes and non-ASCII characters are rejected', () => {
    for (const code of ['10 1', '10_1', '10/1', 'é1']) {
      expect(checkAccountCode(code)).toBe(
        `The account code can only contain alphanumeric characters, dots, and dashes. (account code: ${code})`,
      );
    }
  });
});
