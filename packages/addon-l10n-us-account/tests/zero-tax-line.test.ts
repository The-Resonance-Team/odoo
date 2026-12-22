import { describe, expect, test } from 'bun:test';

import { keepsZeroTaxLine, zeroTaxLineGroupingKey } from '@odoo/addon-l10n-us-account';

describe('keepsZeroTaxLine (account_tax.py:88-98)', () => {
  test('keeps US zero lines on the us chart or for exempt/nontaxable children', () => {
    expect(
      keepsZeroTaxLine({
        countryCode: 'US',
        chartTemplate: 'us',
        exemptParentId: null,
        nontaxableParentId: null,
      }),
    ).toBe(true);
    expect(
      keepsZeroTaxLine({
        countryCode: 'US',
        chartTemplate: 'generic',
        exemptParentId: 1n,
        nontaxableParentId: null,
      }),
    ).toBe(true);
    expect(
      keepsZeroTaxLine({
        countryCode: 'US',
        chartTemplate: 'generic',
        exemptParentId: null,
        nontaxableParentId: 2n,
      }),
    ).toBe(true);
  });

  test('drops other zero lines', () => {
    expect(
      keepsZeroTaxLine({
        countryCode: 'US',
        chartTemplate: 'generic',
        exemptParentId: null,
        nontaxableParentId: null,
      }),
    ).toBe(false);
    expect(
      keepsZeroTaxLine({
        countryCode: 'VN',
        chartTemplate: 'us',
        exemptParentId: null,
        nontaxableParentId: null,
      }),
    ).toBe(false);
    expect(
      keepsZeroTaxLine({
        countryCode: null,
        chartTemplate: null,
        exemptParentId: 1n,
        nontaxableParentId: null,
      }),
    ).toBe(false);
  });

  test('merges the key fragment Odoo writes', () => {
    expect(
      zeroTaxLineGroupingKey({
        countryCode: 'US',
        chartTemplate: 'us',
        exemptParentId: null,
        nontaxableParentId: null,
      }),
    ).toEqual({ __keep_zero_line: true });
    expect(
      zeroTaxLineGroupingKey({
        countryCode: 'VN',
        chartTemplate: 'us',
        exemptParentId: null,
        nontaxableParentId: null,
      }),
    ).toEqual({});
  });
});
