import { describe, expect, test } from 'bun:test';

import { subcontractingLocationValues, subcontractorLocationDefault } from '../index';

// Odoo 20 source: odoo-old/addons/mrp_subcontracting/models/res_company.py.

describe('subcontracting company defaults', () => {
  // _create_subcontracting_location, res_company.py:19-30.
  test('the subcontracting location is an internal location of the company', () => {
    expect(subcontractingLocationValues('Subcontracting', 1n)).toEqual({
      name: 'Subcontracting',
      usage: 'internal',
      companyId: 1n,
    });
  });

  test('the partner subcontractor location default is company dependent', () => {
    expect(subcontractorLocationDefault(12n)).toEqual({
      model: 'res.partner',
      field: 'property_stock_subcontractor',
      value: 12n,
      companyDependent: true,
    });
  });
});
