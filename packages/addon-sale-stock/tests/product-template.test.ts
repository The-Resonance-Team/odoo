// Odoo 20 source: odoo-old/addons/sale_stock/models/product_template.py.
import { describe, expect, test } from 'bun:test';

import { computeReinvoicePolicy, computeServiceType } from '../index';

describe('computeReinvoicePolicy (_compute_reinvoice_policy, product_template.py:11-13)', () => {
  test('a storable product is never reinvoiced', () => {
    expect(computeReinvoicePolicy(true, 'order')).toBe('no');
  });

  test('a non-storable product keeps the sale super() policy', () => {
    expect(computeReinvoicePolicy(false, 'delivery')).toBe('delivery');
  });
});

describe('computeServiceType (_compute_service_type, product_template.py:16-18)', () => {
  test('a storable product is a manual service', () => {
    expect(computeServiceType(true, 'timesheet')).toBe('manual');
  });

  test('a non-storable product keeps the sale super() type', () => {
    expect(computeServiceType(false, 'timesheet')).toBe('timesheet');
  });
});
