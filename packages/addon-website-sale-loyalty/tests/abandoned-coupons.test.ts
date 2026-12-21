import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_ABANDONED_COUPON_VALIDITY_DAYS,
  getAbandonedCouponCutoff,
  getAbandonedCouponDomain,
  getAbandonedCouponValidityDays,
} from '../index';

// Odoo 20 source: odoo-old/addons/website_sale_loyalty/models/sale_order.py
// _gc_abandoned_coupons (237-250).

describe('getAbandonedCouponValidityDays (sale_order.py:237-250)', () => {
  test('the configured value wins, unset or zero fall back to four days', () => {
    expect(getAbandonedCouponValidityDays(5)).toBe(5);
    expect(getAbandonedCouponValidityDays(undefined)).toBe(4);
    expect(getAbandonedCouponValidityDays(null)).toBe(4);
    expect(getAbandonedCouponValidityDays(0)).toBe(4);
    expect(DEFAULT_ABANDONED_COUPON_VALIDITY_DAYS).toBe(4);
  });
});

describe('getAbandonedCouponCutoff (sale_order.py:237-250)', () => {
  test('the cutoff is the Odoo datetime string, exact days before now', () => {
    expect(getAbandonedCouponCutoff(new Date('2026-01-10T12:30:45Z'), 4)).toBe(
      '2026-01-06 12:30:45',
    );
    expect(getAbandonedCouponCutoff(new Date('2026-03-01T00:00:00Z'), 1)).toBe(
      '2026-02-28 00:00:00',
    );
  });
});

describe('getAbandonedCouponDomain (sale_order.py:237-250)', () => {
  test('only old draft website orders with coupons are collected', () => {
    expect(getAbandonedCouponDomain('2026-01-06 12:30:45')).toEqual([
      ['state', '=', 'draft'],
      ['write_date', '<', '2026-01-06 12:30:45'],
      ['website_id', '!=', false],
      ['applied_coupon_ids', '!=', false],
    ]);
  });
});
