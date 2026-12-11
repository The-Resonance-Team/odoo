import { describe, expect, test } from 'bun:test';

import {
  computeRequestOwnerUserId,
  getDefaultEmployeeId,
  getMessageNewEmployeeId,
  getSubscribedPartnerIds,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_maintenance/models/equipment.py
//   maintenance.request: _default_employee_get :98-99, _compute_owner :105-111,
//   create/write subscriptions :113-127, message_new :129-140.

describe('maintenance.request HR extension', () => {
  test('the default employee is the current user employee (:98-99)', () => {
    expect(getDefaultEmployeeId(4n)).toBe(4n);
    expect(getDefaultEmployeeId(null)).toBeNull();
  });

  test('the owner follows the employee only when assigned to an employee (:105-111)', () => {
    expect(computeRequestOwnerUserId({ equipmentAssignTo: 'employee', employeeUserId: 7n })).toBe(
      7n,
    );
    expect(
      computeRequestOwnerUserId({ equipmentAssignTo: 'department', employeeUserId: 7n }),
    ).toBeNull();
    expect(computeRequestOwnerUserId({ equipmentAssignTo: null, employeeUserId: 7n })).toBeNull();
  });

  test('the employee user partner is subscribed (:113-127)', () => {
    expect(getSubscribedPartnerIds(9n)).toEqual([9n]);
    expect(getSubscribedPartnerIds(null)).toEqual([]);
  });

  test('message_new fills the employee only for a known author email (:129-140)', () => {
    expect(
      getMessageNewEmployeeId({
        authorEmail: 'a@example.com',
        matchingUserExists: true,
        currentUserEmployeeId: 4n,
      }),
    ).toBe(4n);
    expect(
      getMessageNewEmployeeId({
        authorEmail: 'a@example.com',
        matchingUserExists: false,
        currentUserEmployeeId: 4n,
      }),
    ).toBeNull();
    expect(
      getMessageNewEmployeeId({
        authorEmail: null,
        matchingUserExists: true,
        currentUserEmployeeId: 4n,
      }),
    ).toBeNull();
  });
});
