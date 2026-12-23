import { describe, expect, test } from 'bun:test';

import {
  addPosGstrSections,
  gstrSectionForLine,
  isPosClosingOrReversalLine,
  type GstrTaxTagIds,
  type PosClosingMoveLine,
} from '@odoo/addon-l10n-in-pos';

/** Expected sections from l10n_in_pos/models/account_move_line.py:13-32. */
const tags: GstrTaxTagIds = {
  eco_9_5: 900,
  cgst: [1, 2],
  sgst: [3],
  igst: [4],
  cess: [5],
};

const line = (taxTagIds: number[], taxTypes: string[] = []) => ({ taxTagIds, taxTypes });

describe('gstrSectionForLine (account_move_line.py:13-25)', () => {
  test('the eco 9.5 tag wins over everything', () => {
    expect(gstrSectionForLine(line([900]), tags)).toBe('sale_eco_9_5');
    expect(gstrSectionForLine(line([900, 1], ['nil_rated']), tags)).toBe('sale_eco_9_5');
  });

  test('any GST tag is B2C services, before the tax type checks', () => {
    for (const tag of [1, 2, 3, 4, 5]) {
      expect(gstrSectionForLine(line([tag]), tags)).toBe('sale_b2cs');
    }
    expect(gstrSectionForLine(line([3], ['nil_rated']), tags)).toBe('sale_b2cs');
  });

  test('tax types in Odoo order: nil rated, exempt, non-GST, out of scope', () => {
    expect(gstrSectionForLine(line([], ['nil_rated']), tags)).toBe('sale_nil_rated');
    expect(gstrSectionForLine(line([], ['exempt']), tags)).toBe('sale_exempt');
    expect(gstrSectionForLine(line([], ['non_gst']), tags)).toBe('sale_non_gst_supplies');
    expect(gstrSectionForLine(line([], ['gst']), tags)).toBe('sale_out_of_scope');
    expect(gstrSectionForLine(line([]), tags)).toBe('sale_out_of_scope');
  });
});

describe('isPosClosingOrReversalLine (account_move_line.py:27-32)', () => {
  const base: PosClosingMoveLine = {
    countryCode: 'IN',
    moveType: 'entry',
    displayType: 'product',
    hasPosSession: false,
    hasReversedPosOrder: false,
  };

  test('an Indian entry product/tax line of a POS session or reversed order', () => {
    expect(isPosClosingOrReversalLine({ ...base, hasPosSession: true })).toBe(true);
    expect(isPosClosingOrReversalLine({ ...base, hasReversedPosOrder: true })).toBe(true);
    expect(isPosClosingOrReversalLine({ ...base, displayType: 'tax', hasPosSession: true })).toBe(
      true,
    );
  });

  test('everything else is rejected', () => {
    expect(isPosClosingOrReversalLine(base)).toBe(false);
    expect(isPosClosingOrReversalLine({ ...base, countryCode: 'VN', hasPosSession: true })).toBe(
      false,
    );
    expect(
      isPosClosingOrReversalLine({ ...base, moveType: 'out_invoice', hasPosSession: true }),
    ).toBe(false);
    expect(
      isPosClosingOrReversalLine({ ...base, displayType: 'payment', hasPosSession: true }),
    ).toBe(false);
  });
});

describe('addPosGstrSections (account_move_line.py:8-41)', () => {
  interface Row extends PosClosingMoveLine {
    readonly name: string;
    readonly taxTagIds: number[];
    readonly taxTypes: string[];
  }
  const row = (name: string, values: Partial<Row> = {}): Row => ({
    name,
    countryCode: 'IN',
    moveType: 'entry',
    displayType: 'product',
    hasPosSession: true,
    hasReversedPosOrder: false,
    taxTagIds: [],
    taxTypes: [],
    ...values,
  });

  test('groups the closing lines and unions them after the existing section', () => {
    const existing = { sale_b2cs: [{ name: 'existing' }] };
    const first = row('first', { taxTagIds: [1] });
    const second = row('second', { taxTagIds: [3] });
    const nil = row('nil', { taxTypes: ['nil_rated'] });
    const notPos = row('not-pos', { countryCode: 'FR', taxTagIds: [1] });
    const result = addPosGstrSections(existing, [first, second, nil, notPos], tags);
    expect(result.sale_b2cs).toEqual([{ name: 'existing' }, first, second]);
    expect(result.sale_nil_rated).toEqual([nil]);
    expect(result.sale_out_of_scope).toBeUndefined();
  });

  test('a duplicate line is kept once, in first-seen order', () => {
    const first = row('first', { taxTagIds: [1] });
    const result = addPosGstrSections({ sale_b2cs: [first] }, [first], tags);
    expect(result.sale_b2cs).toEqual([first]);
  });

  test('with no closing line the result is unchanged', () => {
    const existing = { sale_b2cs: [{ name: 'existing' }] };
    const result = addPosGstrSections(existing, [row('not-pos', { countryCode: 'FR' })], tags);
    expect(result).toEqual(existing);
  });
});
