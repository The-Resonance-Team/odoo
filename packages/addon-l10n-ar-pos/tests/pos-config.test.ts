import { describe, expect, test } from 'bun:test';

import { defaultPartnerId, limitedPartnerRows, posDataRead } from '@odoo/addon-l10n-ar-pos';

// Ported from odoo-old/addons/l10n_ar_pos/models/pos_config.py and
// static/src/app/services/pos_store.js (Odoo 20 @ 67611077d3ee). Odoo runs
// these through recordsets and the ORM; the rewrite calls the pure functions
// with the same values.

describe('limited partner loading (pos_config.py:7-11)', () => {
  test('the anonymous final consumer is appended when absent', () => {
    expect(limitedPartnerRows([[1n], [2n]], 9n)).toEqual([[1n], [2n], [9n]]);
  });

  test('an existing one-column row is not duplicated', () => {
    expect(limitedPartnerRows([[1n], [9n]], 9n)).toEqual([[1n], [9n]]);
  });

  test('a wider row holding the id does not count: Odoo compares tuples', () => {
    expect(limitedPartnerRows([[9n, 1n]], 9n)).toEqual([[9n, 1n], [9n]]);
  });

  test('an empty list still loads the consumer', () => {
    expect(limitedPartnerRows([], 9n)).toEqual([[9n]]);
  });

  test('the input rows are left untouched', () => {
    const rows = [[1n]];
    limitedPartnerRows(rows, 9n);
    expect(rows).toEqual([[1n]]);
  });
});

describe('POS data read (pos_config.py:13-18)', () => {
  test('an Argentine company adds the consumer id to the first record only', () => {
    expect(posDataRead([{ id: 1 }, { id: 2 }], 'AR', 9n)).toEqual([
      { id: 1, _consumidor_final_anonimo_id: 9n },
      { id: 2 },
    ]);
  });

  test('an existing value is overwritten like a dict assignment', () => {
    expect(posDataRead([{ _consumidor_final_anonimo_id: 3n }], 'AR', 9n)).toEqual([
      { _consumidor_final_anonimo_id: 9n },
    ]);
  });

  test('no read record stays empty', () => {
    expect(posDataRead([], 'AR', 9n)).toEqual([]);
  });

  test('a non-Argentine or unset company country is unchanged', () => {
    expect(posDataRead([{ id: 1 }], 'UY', 9n)).toEqual([{ id: 1 }]);
    expect(posDataRead([{ id: 1 }], null, 9n)).toEqual([{ id: 1 }]);
  });

  test('the input records are not mutated', () => {
    const records = [{ id: 1 }];
    posDataRead(records, 'AR', 9n);
    expect(records).toEqual([{ id: 1 }]);
  });
});

describe('default POS partner (pos_store.js:17-22)', () => {
  test('an Argentine POS defaults to the anonymous final consumer', () => {
    expect(defaultPartnerId({ isAr: true, consumidorFinalId: 9n, basePartnerId: 4n })).toBe(9n);
  });

  test('any other POS keeps the base answer', () => {
    expect(defaultPartnerId({ isAr: false, consumidorFinalId: 9n, basePartnerId: 4n })).toBe(4n);
    expect(
      defaultPartnerId({ isAr: false, consumidorFinalId: 9n, basePartnerId: null }),
    ).toBeNull();
  });
});
