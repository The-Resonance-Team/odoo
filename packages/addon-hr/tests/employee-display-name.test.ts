import { describe, expect, test } from 'bun:test';

import { computeEmployeeDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_employee.py:1535-1541, falling
// back to odoo/orm/models.py:1503-1519 and Char.convert_to_display_name
// (odoo/orm/fields.py:1220-1222).

describe('computeEmployeeDisplayName (_compute_display_name, :1535-1541)', () => {
  test('with read access the employee name is the display name', () => {
    expect(computeEmployeeDisplayName({ hasReadAccess: true, name: 'Georges' })).toBe('Georges');
  });

  test('an empty name converts to Odoo False', () => {
    // models.py:1512-1515 with fields.py:1220-1222.
    expect(computeEmployeeDisplayName({ hasReadAccess: true, name: '' })).toBe(false);
    expect(computeEmployeeDisplayName({ hasReadAccess: true, name: null })).toBe(false);
    expect(computeEmployeeDisplayName({ hasReadAccess: true })).toBe(false);
  });

  test('without read access the public employee display name is copied', () => {
    expect(
      computeEmployeeDisplayName({
        hasReadAccess: false,
        name: 'Private Name',
        publicDisplayName: 'Public Name',
      }),
    ).toBe('Public Name');
    expect(computeEmployeeDisplayName({ hasReadAccess: false, name: 'Private Name' })).toBe(false);
  });
});
