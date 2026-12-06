import { describe, expect, test } from 'bun:test';

import { getAvailableUoms, getMainUom, getVariantAvailableUoms, hasMultipleUoms } from '../index';

describe('product UoM selection', () => {
  test('the main unit is uom_id (product_template.py:1876-1884)', () => {
    expect(getMainUom({ uomId: 5n })).toBe(5n);
  });

  test('available units are the main one plus packagings when enabled (product_template.py:1867-1874)', () => {
    expect(getAvailableUoms({ uomId: 5n, uomIds: [6n, 7n] }, true)).toEqual([5n, 6n, 7n]);
    expect(getAvailableUoms({ uomId: 5n }, true)).toEqual([5n]);
    expect(getAvailableUoms({ uomId: 5n, uomIds: [6n, 7n] }, false)).toEqual([5n]);
  });

  test('the recordset union keeps order and removes duplicates', () => {
    expect(getAvailableUoms({ uomId: 5n, uomIds: [5n, 6n] }, true)).toEqual([5n, 6n]);
  });

  test('combo products never have multiple units (product_template.py:1862-1865)', () => {
    expect(hasMultipleUoms({ type: 'combo', uomId: 5n, uomIds: [6n] }, true)).toBe(false);
    expect(hasMultipleUoms({ type: 'consu', uomId: 5n }, true)).toBe(false);
    expect(hasMultipleUoms({ type: 'consu', uomId: 5n, uomIds: [6n] }, true)).toBe(true);
    expect(hasMultipleUoms({ type: 'consu', uomId: 5n, uomIds: [6n] }, false)).toBe(false);
  });

  test('a variant adds its extra packagings only when enabled (product_product.py:1456-1461)', () => {
    expect(getVariantAvailableUoms({ uomId: 5n, uomIds: [6n] }, [7n], true)).toEqual([5n, 6n, 7n]);
    expect(getVariantAvailableUoms({ uomId: 5n }, [7n], false)).toEqual([5n]);
  });
});
