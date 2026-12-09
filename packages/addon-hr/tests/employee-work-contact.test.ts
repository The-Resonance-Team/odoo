import { describe, expect, test } from 'bun:test';

import {
  checkWorkContactCreation,
  computeWorkContactCreationValues,
  computeWorkContactDetails,
  computeWorkContactWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_employee.py:1217-1235 and
// :1247-1284. Odoo cases: odoo-old/addons/hr/tests/test_hr_employee.py
// (test_user_contact_phone_sync, test_change_work_email_after_removing_user,
// test_employee_update_work_contact_id).

describe('computeWorkContactDetails (_compute_work_contact_details, :1247-1254)', () => {
  test('a contact of one employee gives the work phone and email', () => {
    expect(
      computeWorkContactDetails({
        hasWorkContact: true,
        contactEmployeeCount: 1,
        contactPhone: '+32 470 00 00 00',
        contactEmail: 'contact@example.com',
      }),
    ).toEqual({ workPhone: '+32 470 00 00 00', workEmail: 'contact@example.com' });
  });

  test('a contact shared by several employees changes nothing', () => {
    // test_user_contact_phone_sync: the second employee keeps its own values.
    expect(
      computeWorkContactDetails({
        hasWorkContact: true,
        contactEmployeeCount: 2,
        contactPhone: '12345',
        contactEmail: 'shared@example.com',
      }),
    ).toBeNull();
  });

  test('without a work contact nothing is computed', () => {
    expect(
      computeWorkContactDetails({ hasWorkContact: false, contactEmployeeCount: 0 }),
    ).toBeNull();
  });

  test('an empty contact value clears the field', () => {
    expect(
      computeWorkContactDetails({
        hasWorkContact: true,
        contactEmployeeCount: 1,
        contactPhone: null,
        contactEmail: null,
      }),
    ).toEqual({ workPhone: null, workEmail: null });
  });
});

describe('computeWorkContactWrite (_inverse_work_contact_details, :1255-1284)', () => {
  const base = {
    hasWorkContact: true,
    contactEmployeeCount: 1,
    contactEmail: 'contact@example.com',
    contactPhone: '111',
    workEmail: 'contact@example.com',
    privateEmail: 'private@example.com',
    workPhone: '111',
    hasUser: false,
    contactHasUsers: false,
  };

  test('without a work contact the employee is queued for creation', () => {
    expect(computeWorkContactWrite({ ...base, hasWorkContact: false })).toEqual({
      createWorkContact: true,
      partnerUpdate: null,
    });
  });

  test('a shared contact is not updated', () => {
    expect(computeWorkContactWrite({ ...base, contactEmployeeCount: 2 })).toEqual({
      createWorkContact: false,
      partnerUpdate: null,
    });
  });

  test('only the changed values are written', () => {
    expect(
      computeWorkContactWrite({
        ...base,
        contactEmail: 'old@example.com',
        workEmail: 'new@example.com',
      }),
    ).toEqual({ createWorkContact: false, partnerUpdate: { email: 'new@example.com' } });
  });

  test('the work email falls back on the private email', () => {
    expect(
      computeWorkContactWrite({
        ...base,
        contactEmail: 'private@example.com',
        workEmail: '',
        privateEmail: 'private@example.com',
      }),
    ).toEqual({ createWorkContact: false, partnerUpdate: null });
    expect(
      computeWorkContactWrite({
        ...base,
        contactEmail: null,
        workEmail: null,
        privateEmail: 'private@example.com',
      }),
    ).toEqual({
      createWorkContact: false,
      partnerUpdate: { email: 'private@example.com' },
    });
  });

  test('no difference writes nothing', () => {
    expect(computeWorkContactWrite(base)).toEqual({
      createWorkContact: false,
      partnerUpdate: null,
    });
  });

  test('a userless employee does not overwrite the contact of a user', () => {
    // test_change_work_email_after_removing_user.
    expect(
      computeWorkContactWrite({
        ...base,
        contactEmail: 'user@example.com',
        workEmail: 'employee@example.com',
        contactHasUsers: true,
      }),
    ).toEqual({ createWorkContact: false, partnerUpdate: null });
    expect(
      computeWorkContactWrite({
        ...base,
        contactEmail: 'user@example.com',
        workEmail: 'employee@example.com',
        hasUser: true,
        contactHasUsers: true,
      }),
    ).toEqual({
      createWorkContact: false,
      partnerUpdate: { email: 'employee@example.com' },
    });
  });
});

describe('computeWorkContactCreationValues and checkWorkContactCreation (:1217-1235)', () => {
  test('the partner values are the employee name, email, phone and company', () => {
    expect(
      computeWorkContactCreationValues({
        name: 'Employee',
        workEmail: 'employee@example.com',
        workPhone: '123',
        companyId: 5n,
      }),
    ).toEqual({
      name: 'Employee',
      workEmail: 'employee@example.com',
      workPhone: '123',
      companyId: 5n,
    });
  });

  test('missing values are Odoo False', () => {
    expect(computeWorkContactCreationValues({ companyId: 5n })).toEqual({
      name: null,
      workEmail: null,
      workPhone: null,
      companyId: 5n,
    });
  });

  test('an employee that already has a contact blocks creation', () => {
    expect(checkWorkContactCreation([false, false])).toBeNull();
    expect(checkWorkContactCreation([])).toBeNull();
    expect(checkWorkContactCreation([false, true])).toBe(
      'Some employee already has a work contact',
    );
  });
});
