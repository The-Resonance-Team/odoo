import { describe, expect, test } from 'bun:test';

import { getProjectDomain } from '../index';

// Odoo 20 source: odoo-old/addons/project_mrp/models/mrp_bom.py:9 and
// odoo-old/addons/project_mrp/models/mrp_production.py:9.

describe('getProjectDomain (mrp_bom.py:9, mrp_production.py:9)', () => {
  test('the project many2one excludes project templates', () => {
    // domain=[('is_template', '=', False)]
    expect(getProjectDomain()).toEqual([{ field: 'is_template', operator: '=', value: false }]);
  });

  test('each call returns a fresh array', () => {
    expect(getProjectDomain()).not.toBe(getProjectDomain());
  });
});
