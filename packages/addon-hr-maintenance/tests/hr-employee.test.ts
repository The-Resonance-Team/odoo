import { describe, expect, test } from 'bun:test';

import { computeEquipmentCount } from '../index';

// Odoo 20 source: odoo-old/addons/hr_maintenance/models/hr_employee.py:10-13
// and hr_employee_public.py:9 (the related equipment_count).

describe('computeEquipmentCount (_compute_equipment_count, :10-13)', () => {
  test('the one2many length', () => {
    expect(computeEquipmentCount([1n, 2n, 3n])).toBe(3);
    expect(computeEquipmentCount([])).toBe(0);
  });
});
