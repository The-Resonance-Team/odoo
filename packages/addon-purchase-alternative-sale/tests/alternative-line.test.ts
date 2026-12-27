import { describe, expect, test } from 'bun:test';

import { applySaleLineToAlternativeLineValue } from '../index';

// Odoo 20 source:
// odoo-old/addons/purchase_alternative_sale/wizard/purchase_alternative_create.py
// _get_alternative_line_value (:10-15) extends the base wizard line value with
// sale_line_id when the source order line is linked to a sale line.
// The only shipped test (tests/test_purchase_alternative_sale.py) is a full ORM
// flow (SO -> auto RFQ -> create alternative) that cannot be verified here; the
// pure decision is covered below.

describe('applySaleLineToAlternativeLineValue (purchase_alternative_create.py:10-15)', () => {
  test('copies sale_line_id when the source line has a sale line', () => {
    const base = {
      productId: 1n,
      productQty: 5,
      uomId: 2n,
      displayType: null,
      analyticDistribution: null,
    };

    const result = applySaleLineToAlternativeLineValue(base, { saleLineId: 99n });

    expect(result).toEqual({
      productId: 1n,
      productQty: 5,
      uomId: 2n,
      displayType: null,
      analyticDistribution: null,
      saleLineId: 99n,
    });
  });

  test('does not add sale_line_id when the source line has no sale line', () => {
    const base = {
      productId: 1n,
      productQty: 1,
      uomId: 3n,
      displayType: null,
      analyticDistribution: { '7': 100 },
      name: 'Custom',
    };

    const result = applySaleLineToAlternativeLineValue(base, { saleLineId: null });

    expect(result).toEqual(base);
    expect('saleLineId' in result).toBe(false);
  });

  test('returns a new object and does not mutate the base value', () => {
    const base = {
      productId: 1n,
      productQty: 2,
      uomId: 4n,
      displayType: null,
      analyticDistribution: null,
    };

    const withSale = applySaleLineToAlternativeLineValue(base, { saleLineId: 10n });
    const withoutSale = applySaleLineToAlternativeLineValue(base, { saleLineId: null });

    expect(withSale).not.toBe(base);
    expect(withoutSale).not.toBe(base);
    expect(base).toEqual({
      productId: 1n,
      productQty: 2,
      uomId: 4n,
      displayType: null,
      analyticDistribution: null,
    });
  });

  test('preserves extra base fields (e.g. display/note name) unchanged', () => {
    const base = {
      productId: 0n,
      productQty: 0,
      uomId: null,
      displayType: 'line_note',
      analyticDistribution: null,
      name: 'note1',
    };

    expect(applySaleLineToAlternativeLineValue(base, { saleLineId: 55n })).toEqual({
      ...base,
      saleLineId: 55n,
    });
  });
});
