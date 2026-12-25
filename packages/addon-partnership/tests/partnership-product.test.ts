import { describe, expect, test } from 'bun:test';

import {
  isSaleableTrackingType,
  PARTNERSHIP_SERVICE_TRACKING,
  PARTNERSHIP_SERVICE_TRACKING_LABEL,
  PARTNERSHIP_SERVICE_TRACKING_ONDELETE,
  PARTNERSHIP_SERVICE_TRACKING_SELECTION,
  saleableTrackingTypes,
} from '../index';

// Odoo source: odoo-old/addons/partnership/models/product_template.py:9-16 and
// tests/test_partnership.py test_partnership_product_domain.

describe('partnership service tracking', () => {
  test('the selection entry is Membership / Partnership (:10)', () => {
    expect(PARTNERSHIP_SERVICE_TRACKING).toBe('partnership');
    expect(PARTNERSHIP_SERVICE_TRACKING_LABEL).toBe('Membership / Partnership');
    expect(PARTNERSHIP_SERVICE_TRACKING_SELECTION).toEqual({
      partnership: 'Membership / Partnership',
    });
    expect(PARTNERSHIP_SERVICE_TRACKING_ONDELETE).toEqual({ partnership: 'set default' });
  });

  test('saleable tracking types append partnership after the base types (:14-16)', () => {
    expect(saleableTrackingTypes(['no', 'event'])).toEqual(['no', 'event', 'partnership']);
  });

  test('the base type list is not modified', () => {
    const base = ['no'];
    saleableTrackingTypes(base);
    expect(base).toEqual(['no']);
  });

  test('a partnership product is in the saleable domain (test_partnership_product_domain)', () => {
    expect(isSaleableTrackingType('partnership', ['no', 'event'])).toBe(true);
    expect(isSaleableTrackingType('event', ['no', 'event'])).toBe(true);
    expect(isSaleableTrackingType('mrp', ['no', 'event'])).toBe(false);
  });
});
