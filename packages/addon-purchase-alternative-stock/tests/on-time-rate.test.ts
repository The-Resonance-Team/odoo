import { describe, expect, test } from 'bun:test';

import { computeOnTimeRatePerc } from '@odoo/addon-purchase-alternative-stock';

// Source: odoo-old/addons/purchase_alternative_stock/models/purchase.py
// (Odoo 20 @ 67611077d3ee).
describe('_compute_on_time_rate_perc (:12-18)', () => {
  test('converts a percentage to a 0..1 ratio for the widget', () => {
    expect(computeOnTimeRatePerc(0)).toBe(0);
    expect(computeOnTimeRatePerc(50)).toBe(0.5);
    expect(computeOnTimeRatePerc(100)).toBe(1);
  });

  test('preserves fractional percentages', () => {
    expect(computeOnTimeRatePerc(12.34)).toBeCloseTo(0.1234);
  });

  test('returns -1 when the vendor has no on-time rate', () => {
    expect(computeOnTimeRatePerc(-1)).toBe(-1);
    expect(computeOnTimeRatePerc(-0.01)).toBe(-1);
  });
});
