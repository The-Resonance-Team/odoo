import { describe, expect, test } from 'bun:test';

import { filterPortalPaymentMethods, type PortalPaymentMethod } from '../index';

const card = { name: 'card', sriPaymentId: 19n };
const transfer = { name: 'transfer', sriPaymentId: 20n };
const noSri = { name: 'cash', sriPaymentId: null };

describe('portal payment method filter', () => {
  // l10n_ec_sale/controllers/portal.py:8-18
  test('keeps only methods with an SRI payment method for Ecuador', () => {
    expect(filterPortalPaymentMethods([card, noSri, transfer], 'EC')).toEqual([card, transfer]);
  });

  test('drops every method without one for Ecuador', () => {
    expect(filterPortalPaymentMethods([noSri], 'EC')).toEqual([]);
  });

  test('returns the list unchanged for another fiscal country', () => {
    const methods: PortalPaymentMethod[] = [card, noSri];
    expect(filterPortalPaymentMethods(methods, 'US')).toBe(methods);
    expect(filterPortalPaymentMethods(methods, null)).toBe(methods);
    // Odoo compares the full code, it is not a substring test.
    expect(filterPortalPaymentMethods(methods, 'SEC')).toBe(methods);
  });
});
