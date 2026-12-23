import { describe, expect, test } from 'bun:test';

import { recordValueMismatches, sameInvoiceMismatches } from '../index';

describe('recordValueMismatches', () => {
  test('reports every differing field of every record', () => {
    const mismatches = recordValueMismatches(
      [
        { amount_total: 10, amount_tax: 1 },
        { amount_total: 20, amount_tax: 2 },
      ],
      [
        { amount_total: 10, amount_tax: 1 },
        { amount_total: 21, amount_tax: 2 },
      ],
    );
    expect(mismatches).toEqual([{ index: 1, field: 'amount_total', expected: 21, actual: 20 }]);
  });

  test('reports a length difference', () => {
    const mismatches = recordValueMismatches([{ a: 1 }], [{ a: 1 }, { a: 2 }]);
    expect(mismatches).toEqual([{ index: 1, field: '__len__', expected: 2, actual: 1 }]);
  });
});

describe('sameInvoiceMismatches', () => {
  const line = { quantity: 2, price_unit: 10, discount: 0, product_id: 'p1', product_uom_id: 'u1' };
  // invoice1 is the expected move: it has date, not invoice_date.
  const expected = {
    partner_id: 'partner',
    date: '2017-01-01',
    currency_id: 'USD',
    amount_untaxed: 20,
    amount_tax: 2,
    amount_total: 22,
    invoice_line_ids: [line],
  };
  // invoice2 is the imported move: it has invoice_date.
  const actual = {
    ...expected,
    date: undefined,
    invoice_date: '2017-01-01',
  };

  test('same values, no mismatches', () => {
    expect(sameInvoiceMismatches(expected, actual)).toEqual([]);
  });

  test('the header is compared on invoice_date, not date', () => {
    const mismatches = sameInvoiceMismatches(expected, { ...actual, invoice_date: '2018-01-01' });
    expect(mismatches.map((mismatch) => mismatch.field)).toEqual(['invoice_date']);
  });

  test('extra header and line kwargs are checked', () => {
    const mismatches = sameInvoiceMismatches(expected, actual, {
      invoiceKwargs: { ref: 'R1' },
      invoiceLineKwargs: [{ price_subtotal: 21 }],
    });
    expect(mismatches.map((mismatch) => mismatch.field)).toEqual(['ref', 'price_subtotal']);
  });

  test('a line-count difference is reported', () => {
    const mismatches = sameInvoiceMismatches(expected, { ...actual, invoice_line_ids: [] });
    expect(mismatches[0]).toEqual({
      index: 0,
      field: 'invoice_line_ids',
      expected: 1,
      actual: 0,
    });
  });
});
