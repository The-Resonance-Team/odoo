import { describe, expect, test } from 'bun:test';

import {
  DATEV_CODE_MAX_LENGTH,
  PRODUCT_ACCOUNT_SEARCH_LIMIT,
  datevCodeFits,
  needsProductAccountFallback,
  productAccountSearchDomain,
} from '@odoo/addon-l10n-de';

describe('DATEV code (l10n_de datev.py:4-8)', () => {
  test('is a four-character field', () => {
    expect(DATEV_CODE_MAX_LENGTH).toBe(4);
    expect(datevCodeFits('')).toBe(true);
    expect(datevCodeFits('1234')).toBe(true);
    expect(datevCodeFits('12345')).toBe(false);
  });
});

describe('needsProductAccountFallback (l10n_de datev.py:13-40)', () => {
  const taxes = [{ id: 7 }, { id: 8 }];

  test('an explicit property account never falls back', () => {
    expect(
      needsProductAccountFallback({ propertyAccountId: 3, resolvedAccount: null, taxes }),
    ).toBe(false);
  });

  test('an empty resolved account falls back', () => {
    expect(
      needsProductAccountFallback({ propertyAccountId: null, resolvedAccount: null, taxes }),
    ).toBe(true);
  });

  test('falls back when the account taxes miss the first applicable tax', () => {
    expect(
      needsProductAccountFallback({
        propertyAccountId: null,
        resolvedAccount: { id: 1, taxIds: [9] },
        taxes,
      }),
    ).toBe(true);
  });

  test('keeps the account when it already covers the first tax', () => {
    expect(
      needsProductAccountFallback({
        propertyAccountId: null,
        resolvedAccount: { id: 1, taxIds: [7, 9] },
        taxes,
      }),
    ).toBe(false);
  });

  test('keeps a taxless account and a taxless product', () => {
    expect(
      needsProductAccountFallback({
        propertyAccountId: null,
        resolvedAccount: { id: 1, taxIds: [] },
        taxes,
      }),
    ).toBe(false);
    expect(
      needsProductAccountFallback({
        propertyAccountId: null,
        resolvedAccount: { id: 1, taxIds: [9] },
        taxes: [],
      }),
    ).toBe(false);
  });
});

describe('productAccountSearchDomain (l10n_de datev.py:21-27)', () => {
  test('appends the group and tax filters to the company domain', () => {
    const companyDomain = [['company_ids', 'in', [1]]];
    expect(
      productAccountSearchDomain({ companyDomain, internalGroup: 'income', taxIds: [7, 8] }),
    ).toEqual([
      ['company_ids', 'in', [1]],
      ['internal_group', '=', 'income'],
      ['tax_ids', 'in', [7, 8]],
    ]);
  });

  test('expense uses the expense group', () => {
    expect(
      productAccountSearchDomain({ companyDomain: [], internalGroup: 'expense', taxIds: [2] }),
    ).toEqual([
      ['internal_group', '=', 'expense'],
      ['tax_ids', 'in', [2]],
    ]);
  });

  test('the search keeps one row', () => {
    expect(PRODUCT_ACCOUNT_SEARCH_LIMIT).toBe(1);
  });
});
