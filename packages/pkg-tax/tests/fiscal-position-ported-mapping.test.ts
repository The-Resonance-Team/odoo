// Ported from odoo/addons/account/tests/test_fiscal_position.py (Odoo 20, commit 67611077d3ee): the cases that
// exercise `map_tax`, `map_account` and the computed maps. The ORM parts (copy, create defaults, Command
// writes) and the document flows are not ported; see docs/DIFF.md.
import { describe, expect, test } from 'bun:test';

import { computeAll } from '@odoo/pkg-tax';
import {
  computeAccountMap,
  computeTaxMap,
  mapAccount,
  mapTax,
  type FiscalPositionInput,
} from '@odoo/pkg-tax/fiscal-position';

const position = (
  id: string,
  taxMap: [string, string[]][] = [],
  accountMap: [string, string][] = [],
): FiscalPositionInput => ({ id, taxMap: new Map(taxMap), accountMap: new Map(accountMap) });
const tax = (id: string, fiscalPositionIds: string[] = []) => ({ id, fiscalPositionIds });

describe('test_20_fp_one_tax_2m (:97)', () => {
  test('a source tax with two destination taxes maps to both', () => {
    const dests = [
      { id: 'tax_a_dest', originalTaxIds: ['tax_a'] },
      { id: 'tax_b_dest', originalTaxIds: ['tax_a'] },
    ];
    const taxMap = computeTaxMap(dests);
    expect(taxMap.get('tax_a')).toEqual(['tax_a_dest', 'tax_b_dest']);
    const mapped = mapTax({ id: 'fp', taxMap }, [tax('tax_a')]);
    expect(new Set(mapped)).toEqual(new Set(['tax_a_dest', 'tax_b_dest']));
  });
});

describe('test_duplicate_replacement_tax (:115)', () => {
  test('a copy of the replacement tax has no original tax, so the mapping is unchanged', () => {
    const original = computeTaxMap([{ id: 'replacement', originalTaxIds: ['source'] }]);
    const withCopy = computeTaxMap([
      { id: 'replacement', originalTaxIds: ['source'] },
      { id: 'replacement_copy', originalTaxIds: [] },
    ]);
    expect(withCopy).toEqual(original);
    expect(mapTax({ id: 'fp', taxMap: withCopy }, [tax('source')])).toEqual(['replacement']);
  });

  test('the mapped tax computes 119 included for 100 at 19%', () => {
    const result = computeAll({
      priceUnit: 100,
      quantity: 1,
      roundingMethod: 'round_per_line',
      taxes: [{ id: 1, sequence: 1, amount: 19, amountType: 'percent', includeBaseAmount: false }],
    });
    expect(result.totalIncluded).toBe(119);
  });
});

describe('test_domestic_fp_map_self (:248)', () => {
  test('a tax mapped to itself stays, and one replaced by another position is dropped', () => {
    const fp = position('fp_domestic', [['tax_domestic', ['tax_domestic']]]);
    expect(mapTax(fp, [tax('tax_domestic', ['fp_domestic'])])).toEqual(['tax_domestic']);
    expect(mapTax(fp, [tax('tax_foreign', ['fp_other'])])).toEqual([]);
  });
});

describe('test_tax_map_if_not_in_fiscal_position (:376)', () => {
  const fp = position('fp');
  test.each([
    ['no position on the tax', tax('t'), ['t']],
    ['this position on the tax', tax('t', ['fp']), ['t']],
    ['another position only', tax('t', ['other']), []],
    ['this and another position', tax('t', ['other', 'fp']), ['t']],
  ])('%s', (_name, input, expected) => {
    expect(mapTax(fp, [input])).toEqual(expected);
  });
});

describe('map_tax and map_account semantics', () => {
  test('without a position the taxes come back unchanged, duplicates included', () => {
    expect(mapTax(null, [tax('b'), tax('a'), tax('b', ['x'])])).toEqual(['b', 'a', 'b']);
  });

  test('a map entry wins over the fiscal positions of the tax, and the result is deduplicated in order', () => {
    const fp = position('fp', [
      ['s1', ['d']],
      ['s2', ['d', 'e']],
    ]);
    expect(mapTax(fp, [tax('s2', ['other']), tax('s1'), tax('s2')])).toEqual(['d', 'e']);
  });

  test('the mapping is one hop', () => {
    const fp = position('fp', [
      ['a', ['b']],
      ['b', ['c']],
    ]);
    expect(mapTax(fp, [tax('a')])).toEqual(['b']);
  });

  test('map_account maps one hop, keeps unmapped and empty accounts, and the empty position is the identity', () => {
    const fp = position(
      'fp',
      [],
      [
        ['a', 'b'],
        ['b', 'c'],
      ],
    );
    expect(mapAccount(fp, 'a')).toBe('b');
    expect(mapAccount(fp, 'z')).toBe('z');
    expect(mapAccount(fp, null)).toBeNull();
    expect(mapAccount(null, 'a')).toBe('a');
  });

  test('the last line of a repeated source account wins', () => {
    const accountMap = computeAccountMap([
      { srcId: 'a', destId: 'b' },
      { srcId: 'c', destId: 'd' },
      { srcId: 'a', destId: 'e' },
    ]);
    expect([...accountMap]).toEqual([
      ['a', 'e'],
      ['c', 'd'],
    ]);
  });
});
