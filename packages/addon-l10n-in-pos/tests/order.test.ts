import { describe, expect, test } from 'bun:test';

import {
  groupingFunction,
  moveLineValsFromBaseLine,
  prepareAccountMoveLineData,
  prepareBaseLinesWithHsn,
} from '@odoo/addon-l10n-in-pos';

describe('groupingFunction (pos_order.py:7-13)', () => {
  test('without a GST registration type the base key is returned unchanged', () => {
    const base = { partner_id: 1 };
    expect(groupingFunction(base, { l10n_in_hsn_code: '1111' }, null)).toBe(base);
    expect(groupingFunction(base, {}, '')).toBe(base);
  });

  test('with one, the HSN code and UoM id join the key', () => {
    expect(
      groupingFunction(
        { partner_id: 1 },
        { l10n_in_hsn_code: '1111', product_uom_id: 5 },
        'regular',
      ),
    ).toEqual({ partner_id: 1, l10n_in_hsn_code: '1111', product_uom_id: 5 });
  });

  test('absent values default to the empty string, an explicit null is kept', () => {
    expect(groupingFunction({}, {}, 'regular')).toEqual({
      l10n_in_hsn_code: '',
      product_uom_id: '',
    });
    expect(
      groupingFunction({}, { l10n_in_hsn_code: null }, 'regular')['l10n_in_hsn_code'],
    ).toBeNull();
  });

  test('the base key is not mutated', () => {
    const base = Object.freeze({ partner_id: 1 });
    groupingFunction(base, { l10n_in_hsn_code: '1111' }, 'regular');
    expect(base).toEqual({ partner_id: 1 });
  });
});

describe('moveLineValsFromBaseLine (pos_order.py:33-38)', () => {
  test('without a GST registration type the values are unchanged', () => {
    const values = { account_id: 1 };
    expect(moveLineValsFromBaseLine(values, { l10nInHsnCode: '1111', productUomId: 3 }, null)).toBe(
      values,
    );
  });

  test('with one, the HSN code and UoM id are copied', () => {
    expect(
      moveLineValsFromBaseLine(
        { account_id: 1 },
        { l10nInHsnCode: '1111', productUomId: 3 },
        'regular',
      ),
    ).toEqual({ account_id: 1, l10n_in_hsn_code: '1111', product_uom_id: 3 });
  });

  test('a missing HSN is the empty string, a missing UoM is null', () => {
    expect(moveLineValsFromBaseLine({}, {}, 'regular')).toEqual({
      l10n_in_hsn_code: '',
      product_uom_id: null,
    });
  });
});

describe('prepareAccountMoveLineData (pos_order.py:15-31)', () => {
  interface Entry {
    readonly 'account.move.line': Record<string, unknown>;
    readonly metadata: {
      readonly line: {
        readonly l10nInHsnCode: string | null;
        readonly productUomId: number | null;
      } | null;
    } | null;
  }
  const entries: readonly Entry[] = [
    {
      'account.move.line': { account_id: 1 },
      metadata: { line: { l10nInHsnCode: '1111', productUomId: 3 } },
    },
    { 'account.move.line': { account_id: 2 }, metadata: null },
    {
      'account.move.line': { account_id: 3 },
      metadata: { line: null },
    },
  ];

  test('with a GST registration type the metadata line fills the move values', () => {
    const result = prepareAccountMoveLineData(entries, 'regular');
    expect(result[0]?.['account.move.line']).toEqual({
      account_id: 1,
      l10n_in_hsn_code: '1111',
      product_uom_id: 3,
    });
    expect(result[1]).toBe(entries[1]);
    expect(result[2]).toBe(entries[2]);
  });

  test('the input entries are not mutated', () => {
    prepareAccountMoveLineData(entries, 'regular');
    expect(entries[0]['account.move.line']).toEqual({ account_id: 1 });
  });

  test('without a GST registration type nothing changes', () => {
    expect(prepareAccountMoveLineData(entries, null)).toBe(entries);
  });
});

describe('prepareBaseLinesWithHsn (pos_order_line.py:27-34)', () => {
  const baseLines = [{ id: 1 }, { id: 2 }];
  const lines = [{ l10nInHsnCode: '1111' }, { l10nInHsnCode: null }];

  test('with a GST registration type each index gets its line HSN', () => {
    expect(prepareBaseLinesWithHsn(baseLines, lines, 'regular')).toEqual([
      { id: 1, l10n_in_hsn_code: '1111' },
      { id: 2, l10n_in_hsn_code: null },
    ]);
  });

  test('without one the base lines are unchanged', () => {
    expect(prepareBaseLinesWithHsn(baseLines, lines, null)).toBe(baseLines);
  });
});
