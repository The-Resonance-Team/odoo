import { describe, expect, test } from 'bun:test';

import { planDepartureEquipmentCleanup } from '../index';

// Odoo 20 source: odoo-old/addons/hr_maintenance/models/hr_employee_departure.py:9-30.
// Odoo case: tests/test_employee_departure_maintenance.py:10-29 asserts the
// laptop is unassigned after the departure is registered.

describe('planDepartureEquipmentCleanup (action_register, :9-30)', () => {
  test('one equipment posts the singular message and unassigns it', () => {
    expect(
      planDepartureEquipmentCleanup([{ employeeName: 'New Employee', equipmentIds: [10n] }]),
    ).toEqual({
      employeeMessages: [
        { employeeName: 'New Employee', body: '1 equipment has been unassigned from New Employee' },
      ],
      equipmentMessages: [
        {
          equipmentId: 10n,
          body: 'Equipment unassigned due to the end of collaboration with New Employee',
        },
      ],
      unassignedEquipmentIds: [10n],
    });
  });

  test('several equipment posts the plural message', () => {
    const plan = planDepartureEquipmentCleanup([
      { employeeName: 'New Employee', equipmentIds: [10n, 11n] },
    ]);
    expect(plan.employeeMessages).toEqual([
      { employeeName: 'New Employee', body: '2 equipments have been unassigned from New Employee' },
    ]);
    expect(plan.equipmentMessages.map((message) => message.equipmentId)).toEqual([10n, 11n]);
    expect(plan.unassignedEquipmentIds).toEqual([10n, 11n]);
  });

  test('a departure without equipment posts nothing', () => {
    expect(
      planDepartureEquipmentCleanup([{ employeeName: 'New Employee', equipmentIds: [] }]),
    ).toEqual({ employeeMessages: [], equipmentMessages: [], unassignedEquipmentIds: [] });
  });

  test('every departure equipment is unassigned at the end', () => {
    const plan = planDepartureEquipmentCleanup([
      { employeeName: 'A', equipmentIds: [1n] },
      { employeeName: 'B', equipmentIds: [2n, 3n] },
    ]);
    expect(plan.unassignedEquipmentIds).toEqual([1n, 2n, 3n]);
    // The singular message reads self.employee_id.name: the first departure's.
    expect(plan.employeeMessages[0]).toEqual({
      employeeName: 'A',
      body: '1 equipment has been unassigned from A',
    });
  });
});
