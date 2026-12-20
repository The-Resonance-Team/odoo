import { describe, expect, test } from 'bun:test';

import { BgError, accountCodeTerms, aggregationTerms, taxTagReference } from '@odoo/addon-l10n-bg';

const terms = (formula: string): Record<string, string[]> =>
  Object.fromEntries(
    [...aggregationTerms(formula).entries()].map(([code, labels]) => [code, [...labels]]),
  );

describe('report formula references', () => {
  test('taxTagReference strips every leading minus and records the sign', () => {
    expect(taxTagReference('-11')).toEqual({ tagName: '11', negated: true });
    expect(taxTagReference('12_1')).toEqual({ tagName: '12_1', negated: false });
    expect(taxTagReference('--19')).toEqual({ tagName: '19', negated: false });
    expect(taxTagReference('---19rc')).toEqual({ tagName: '19rc', negated: true });
    expect(() => taxTagReference('-')).toThrow(BgError);
  });

  test('aggregationTerms keeps line codes and their expression labels', () => {
    expect(
      terms('BG_TR_41.balance + (BG_TR_42.balance * BG_TR_33.balance) + BG_TR_43.balance'),
    ).toEqual({
      BG_TR_41: ['balance'],
      BG_TR_42: ['balance'],
      BG_TR_33: ['balance'],
      BG_TR_43: ['balance'],
    });
    expect(terms('A.balance + A.other - B.balance')).toEqual({
      A: ['balance', 'other'],
      B: ['balance'],
    });
  });

  test('aggregationTerms drops numeric constants like Odoo', () => {
    expect(terms('A.balance + 1.5 - 2')).toEqual({ A: ['balance'] });
    expect(terms('1 + 2')).toEqual({});
  });

  test('aggregationTerms rejects a term that is not line_code.label', () => {
    expect(() => aggregationTerms('A')).toThrow(BgError);
    expect(() => aggregationTerms('A.b.c')).toThrow(BgError);
  });

  test('accountCodeTerms reads the BG prefixes with their signs', () => {
    expect(accountCodeTerms('4531 + 4532 + 4534 + 4538 + 4539')).toEqual([
      { sign: '+', prefix: '4531', excludedPrefixes: [], balanceCharacter: null },
      { sign: '+', prefix: '4532', excludedPrefixes: [], balanceCharacter: null },
      { sign: '+', prefix: '4534', excludedPrefixes: [], balanceCharacter: null },
      { sign: '+', prefix: '4538', excludedPrefixes: [], balanceCharacter: null },
      { sign: '+', prefix: '4539', excludedPrefixes: [], balanceCharacter: null },
    ]);
  });

  test('accountCodeTerms keeps signs, balance characters and exclusions', () => {
    expect(accountCodeTerms('-40 + 41D')).toEqual([
      { sign: '-', prefix: '40', excludedPrefixes: [], balanceCharacter: null },
      { sign: '+', prefix: '41', excludedPrefixes: [], balanceCharacter: 'D' },
    ]);
    expect(accountCodeTerms('40\\(1,2)')).toEqual([
      { sign: '+', prefix: '40', excludedPrefixes: ['1', '2'], balanceCharacter: null },
    ]);
  });

  test('accountCodeTerms rejects a malformed token', () => {
    expect(() => accountCodeTerms('40\\1,2')).toThrow(BgError);
  });
});
