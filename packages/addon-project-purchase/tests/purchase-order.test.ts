import { describe, expect, test } from 'bun:test';

import { getPurchaseOrderProjectDomain } from '../index';

// Odoo 20 source: odoo-old/addons/project_purchase/models/purchase_order.py:9.
// project_purchase ships no test for this field at the pin.

describe('getPurchaseOrderProjectDomain (project_id field, :9)', () => {
  test('a purchase order never links to a project template', () => {
    expect(getPurchaseOrderProjectDomain()).toEqual([
      { field: 'is_template', operator: '=', value: false },
    ]);
  });

  test('each call returns a fresh domain', () => {
    expect(getPurchaseOrderProjectDomain()).not.toBe(getPurchaseOrderProjectDomain());
  });
});
