import { describe, expect, test } from 'bun:test';

import { withWebsiteId } from '../index';

// Odoo 20 source:
// addons/website_payment/controllers/payment.py:10-18,
// addons/website_payment/controllers/portal.py:67-70.

describe('withWebsiteId (controllers/payment.py:10-18, portal.py:67-70)', () => {
  test('the website id is added to the forwarded values', () => {
    expect(withWebsiteId({ reference: 'INV/1' }, 7)).toEqual({
      reference: 'INV/1',
      website_id: 7,
    });
  });

  test('an empty website recordset is unset', () => {
    expect(withWebsiteId({}, null)).toEqual({ website_id: null });
  });

  test('the input is not modified', () => {
    const values = { reference: 'INV/1' };
    withWebsiteId(values, 7);
    expect(values).toEqual({ reference: 'INV/1' });
  });

  test('an explicit website_id is a duplicate keyword, as in Python', () => {
    expect(() => withWebsiteId({ website_id: 3 }, 7)).toThrow('multiple values');
  });
});
