// Odoo 20 source: odoo-old/addons/website_sale/models/delivery_carrier.py
import { describe, expect, test } from 'bun:test';

import {
  DELIVERY_ESTIMATE_SUPPORTED_TYPES,
  defaultEstimateDateFormat,
  formatEstimateDeliveryDate,
  getDeliveryEstimateSupportedTypes,
  getEstimateDeliveryDays,
  planDeliveryTypeWrite,
} from '../index';

describe('getDeliveryEstimateSupportedTypes (delivery_carrier.py:42-48)', () => {
  test('fixed and base_on_rule can estimate a delivery date', () => {
    expect(getDeliveryEstimateSupportedTypes()).toEqual(['fixed', 'base_on_rule']);
    expect(DELIVERY_ESTIMATE_SUPPORTED_TYPES).toEqual(['fixed', 'base_on_rule']);
  });
});

describe('planDeliveryTypeWrite (delivery_carrier.py:28-40)', () => {
  test('switching between supported types keeps the estimate settings', () => {
    expect(planDeliveryTypeWrite({ deliveryType: 'base_on_rule' })).toEqual({
      estimateValues: {},
      resetEstimate: false,
    });
  });

  test('switching to an unsupported type resets the estimate settings', () => {
    expect(planDeliveryTypeWrite({ deliveryType: 'base_on_rule' }, ['fixed'])).toEqual({
      resetEstimate: true,
      estimateValues: {
        enableDeliveryEstimate: false,
        deliveryEstimateLeadDays: 0,
        deliveryEstimateRangeDays: 0,
        deliveryCalendarId: false,
      },
    });
  });

  test('a write without delivery_type changes nothing', () => {
    expect(planDeliveryTypeWrite({})).toEqual({ estimateValues: {}, resetEstimate: false });
  });

  test('a false delivery type is unsupported and resets', () => {
    expect(planDeliveryTypeWrite({ deliveryType: false }).resetEstimate).toBe(true);
  });
});

describe('getEstimateDeliveryDays (delivery_carrier.py:50-70)', () => {
  const availableDays = [
    '2026-01-05',
    '2026-01-06',
    '2026-01-07',
    '2026-01-08',
    '2026-01-09',
    '2026-01-12',
    '2026-01-13',
    '2026-01-14',
  ];

  test('disabled estimates have no day', () => {
    expect(
      getEstimateDeliveryDays({
        enableDeliveryEstimate: false,
        leadDays: 1,
        rangeDays: 5,
        availableDays,
      }),
    ).toEqual([]);
  });

  test('keeps the days inside the lead..lead+range window', () => {
    expect(
      getEstimateDeliveryDays({
        enableDeliveryEstimate: true,
        leadDays: 1,
        rangeDays: 5,
        availableDays,
      }),
    ).toEqual(['2026-01-06', '2026-01-07', '2026-01-08', '2026-01-09', '2026-01-12', '2026-01-13']);
  });

  test('a zero lead keeps the first range+1 days', () => {
    expect(
      getEstimateDeliveryDays({
        enableDeliveryEstimate: true,
        leadDays: 0,
        rangeDays: 2,
        availableDays,
      }),
    ).toEqual(['2026-01-05', '2026-01-06', '2026-01-07']);
  });

  test('a window past the available days is clipped', () => {
    expect(
      getEstimateDeliveryDays({
        enableDeliveryEstimate: true,
        leadDays: 5,
        rangeDays: 90,
        availableDays,
      }),
    ).toEqual(['2026-01-12', '2026-01-13', '2026-01-14']);
  });
});

describe('formatEstimateDeliveryDate (delivery_carrier.py:72-78)', () => {
  test('formats as MMM d, yyyy in English', () => {
    expect(formatEstimateDeliveryDate(new Date(Date.UTC(2026, 0, 5)))).toBe('Jan 5, 2026');
    expect(defaultEstimateDateFormat(new Date(Date.UTC(2026, 11, 20)))).toBe('Dec 20, 2026');
  });

  test('the formatter is a seam for the caller locale', () => {
    expect(formatEstimateDeliveryDate(new Date(Date.UTC(2026, 0, 5)), () => '05/01/2026')).toBe(
      '05/01/2026',
    );
  });
});
