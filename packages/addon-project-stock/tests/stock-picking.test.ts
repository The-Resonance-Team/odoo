import { describe, expect, test } from 'bun:test';

import { getProjectPickingDomain } from '../index';

// Odoo 20 source: odoo-old/addons/project_stock/models/stock_picking.py:8.
// project_stock ships no tests at the pin; the template flag the domain
// filters is exercised by project/tests/test_project_template.py:16,26 (a
// template is is_template=True) and :98 (a normal project is False).

describe('getProjectPickingDomain (project_id field domain, :8)', () => {
  test('a picking links to a project, never to a project template', () => {
    expect(getProjectPickingDomain()).toEqual([
      { field: 'is_template', operator: '=', value: false },
    ]);
  });

  test('each call returns a fresh array', () => {
    expect(getProjectPickingDomain()).not.toBe(getProjectPickingDomain());
  });
});
