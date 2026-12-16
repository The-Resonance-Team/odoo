// Odoo 20 source: odoo-old/addons/purchase_stock/models/res_partner.py
// (:41-109). test_purchase_order_process.py (:58-72) covers the on-time rate;
// the rest are derived from the cited source lines.
import { describe, expect, test } from 'bun:test';

import { computeHighlightedDisplayName, computeOnTimeRate, sortNameSearchVendors } from '../index';

describe('computeOnTimeRate (_compute_on_time_rate, res_partner.py:41-78)', () => {
  const line = (id: bigint, partnerId: bigint, qty: number) => ({
    id,
    partnerId,
    productUomQty: qty,
    datePromised: new Date('2026-01-10T00:00:00Z'),
  });

  test('the share of ordered quantity received on time is a percentage', () => {
    // test_purchase_order_process.py:70: a fully received order gives 100.
    const result = computeOnTimeRate({
      lines: [line(1n, 1n, 10)],
      moves: [{ purchaseLineId: 1n, date: new Date('2026-01-09T12:00:00Z'), quantity: 10 }],
      partnerIds: [1n],
    });
    expect(result.get(1n)).toBe(100);
  });

  test('a late move does not count toward the on-time quantity', () => {
    const result = computeOnTimeRate({
      lines: [line(1n, 1n, 10)],
      moves: [{ purchaseLineId: 1n, date: new Date('2026-01-11T12:00:00Z'), quantity: 10 }],
      partnerIds: [1n],
    });
    expect(result.get(1n)).toBe(0);
  });

  test('partial receipts are proportional', () => {
    const result = computeOnTimeRate({
      lines: [line(1n, 1n, 10)],
      moves: [{ purchaseLineId: 1n, date: new Date('2026-01-09T12:00:00Z'), quantity: 3 }],
      partnerIds: [1n],
    });
    expect(result.get(1n)).toBe(30);
  });

  test('a partner without data is -1', () => {
    // test_purchase_order_process.py:63: a negative number indicates no data.
    const result = computeOnTimeRate({ lines: [], moves: [], partnerIds: [1n] });
    expect(result.get(1n)).toBe(-1);
  });

  test('a partner with lines but no ordered quantity is -1', () => {
    const result = computeOnTimeRate({
      lines: [line(1n, 1n, 0)],
      moves: [],
      partnerIds: [1n],
    });
    expect(result.get(1n)).toBe(-1);
  });
});

describe('sortNameSearchVendors (name_search, res_partner.py:80-97)', () => {
  const results = [
    { id: 1n, name: 'Abigail' },
    { id: 2n, name: 'Wood' },
  ];

  test('without the highlight flag the results are unchanged', () => {
    expect(
      sortNameSearchVendors({
        highlightSupplier: false,
        hasProduct: true,
        results,
        sellerPartnerIds: [2n],
        limit: 100,
      }),
    ).toEqual(results);
  });

  test('the product vendors come first and extra vendor results are appended', () => {
    expect(
      sortNameSearchVendors({
        highlightSupplier: true,
        hasProduct: true,
        results,
        sellerPartnerIds: [2n],
        extraVendorResults: [{ id: 3n, name: 'Zut' }],
        limit: 100,
      }),
    ).toEqual([
      { id: 2n, name: 'Wood' },
      { id: 1n, name: 'Abigail' },
      { id: 3n, name: 'Zut' },
    ]);
  });

  test('the result is capped by the limit', () => {
    expect(
      sortNameSearchVendors({
        highlightSupplier: true,
        hasProduct: true,
        results,
        sellerPartnerIds: [2n],
        limit: 1,
      }),
    ).toEqual([{ id: 2n, name: 'Wood' }]);
  });
});

describe('computeHighlightedDisplayName (_compute_display_name, res_partner.py:99-109)', () => {
  const base = {
    highlightSupplier: true,
    formattedDisplayName: true,
    hasProduct: true,
    partnerId: 2n,
    sellerPartnerIds: [2n],
    currentDisplayName: 'Wood',
  };

  test('a vendor of the product is bold in an expanded dropdown', () => {
    expect(computeHighlightedDisplayName(base)).toBe('**Wood**');
    expect(computeHighlightedDisplayName({ ...base, partnerId: 1n })).toBe('Wood');
  });

  test('without the flags the name is unchanged', () => {
    expect(computeHighlightedDisplayName({ ...base, highlightSupplier: false })).toBe('Wood');
    expect(computeHighlightedDisplayName({ ...base, formattedDisplayName: false })).toBe('Wood');
    expect(computeHighlightedDisplayName({ ...base, hasProduct: false })).toBe('Wood');
  });
});
