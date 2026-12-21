import { describe, expect, test } from 'bun:test';

import { aggregationTerms, taxTagName } from '@odoo/addon-l10n-kz';

describe('taxTagName (_get_tax_tags_domain)', () => {
  test('removes every leading hyphen and nothing else', () => {
    expect(taxTagName('-I. With the issuance of invoices net')).toBe(
      'I. With the issuance of invoices net',
    );
    expect(taxTagName('--Turnover')).toBe('Turnover');
    expect(taxTagName('On invoices tax')).toBe('On invoices tax');
  });

  test('does not trim surrounding whitespace', () => {
    expect(taxTagName('- Turnover')).toBe(' Turnover');
    expect(taxTagName(' Turnover ')).toBe(' Turnover ');
  });
});

describe('aggregationTerms (_get_aggregation_terms_details)', () => {
  test('groups the labels read from each line code', () => {
    const terms = aggregationTerms('A.balance + B.balance + A.other');
    expect([...terms.entries()]).toEqual([
      ['A', new Set(['balance', 'other'])],
      ['B', new Set(['balance'])],
    ]);
  });

  test('ignores parentheses, whitespace, division and multiplication', () => {
    const terms = aggregationTerms('(A.net / (A.net + B.tax)) * 100');
    expect([...terms.keys()]).toEqual(['A', 'B']);
    expect([...(terms.get('B') ?? [])]).toEqual(['tax']);
  });

  test('skips numeric terms', () => {
    expect([...aggregationTerms('A.net + 100 + 0.5 - 3.25').keys()]).toEqual(['A']);
  });

  test('rejects a term that is not one code.label pair', () => {
    expect(() => aggregationTerms('A + B.net')).toThrow('invalid aggregation term: A');
    expect(() => aggregationTerms('A.b.c')).toThrow('invalid aggregation term: A.b.c');
    expect(() => aggregationTerms('A.')).toThrow('invalid aggregation term: A.');
  });
});
