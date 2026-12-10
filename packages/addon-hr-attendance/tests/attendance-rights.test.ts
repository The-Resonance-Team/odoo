import { describe, expect, test } from 'bun:test';
import {
  computeAllowedWorkEntryTypeIds,
  computeCanEdit,
  computeIsManager,
  computeWorkedHours,
  getWorkEntryTypeDomain,
} from '@odoo/addon-hr-attendance';

// Odoo 20 source: odoo-old/addons/hr_attendance/models/hr_attendance.py
// (pinned 67611077d3ee).

describe('manager rights', () => {
  const base = {
    userId: 7,
    attendanceManagerId: null as number | null,
    employeeUserId: null as number | null,
    hasManagerGroup: false,
    hasOfficerGroup: false,
    hasOwnGroup: false,
  };

  // _compute_is_manager (:154-161), _compute_can_edit (:164-166). Odoo cases:
  // test_hr_attendance_self_edit_role.py:40-52 (own user edits own
  // attendance) and test_hr_attendance_process.py:147-165 (rights by group).
  test('the manager group grants manager rights on every attendance', () => {
    expect(
      computeIsManager({
        ...base,
        hasManagerGroup: true,
        attendanceManagerId: 99,
        employeeUserId: 99,
      }),
    ).toEqual({ isManager: true, isOwn: false });
  });

  test('an officer manages only the employee they are attendance manager of', () => {
    expect(computeIsManager({ ...base, hasOfficerGroup: true, attendanceManagerId: 7 })).toEqual({
      isManager: true,
      isOwn: false,
    });
    expect(computeIsManager({ ...base, hasOfficerGroup: true, attendanceManagerId: 8 })).toEqual({
      isManager: false,
      isOwn: false,
    });
  });

  test('the own group covers the user own employee', () => {
    expect(computeIsManager({ ...base, hasOwnGroup: true, employeeUserId: 7 })).toEqual({
      isManager: false,
      isOwn: true,
    });
    expect(computeIsManager({ ...base, hasOwnGroup: true, employeeUserId: 8 })).toEqual({
      isManager: false,
      isOwn: false,
    });
  });

  test('can edit follows manager or own', () => {
    expect(computeCanEdit({ isManager: false, isOwn: false })).toBe(false);
    expect(computeCanEdit({ isManager: true, isOwn: false })).toBe(true);
    expect(computeCanEdit({ isManager: false, isOwn: true })).toBe(true);
  });
});

describe('work entry type domain', () => {
  // _get_work_entry_type_domain (:186-194). Odoo case:
  // test_hr_attendance_work_entry_type_domain.py:51-62.
  test('the domain is the working-time types of the company country', () => {
    expect(getWorkEntryTypeDomain({ employeeCompanyCountryId: 12 })).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', 'in', [12]],
    ]);
  });

  test('an explicit country list is used as is, False included', () => {
    expect(getWorkEntryTypeDomain({ countryIds: [12, null] })).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', 'in', [12, null]],
    ]);
  });

  test('an empty country list asks for the types without a country', () => {
    expect(getWorkEntryTypeDomain({ countryIds: [] })).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', '=', false],
    ]);
  });

  test('the default of a company without country is the False country', () => {
    expect(getWorkEntryTypeDomain({ employeeCompanyCountryId: null })).toEqual([
      ['count_as', '=', 'working_time'],
      ['country_id', 'in', [null]],
    ]);
  });
});

describe('allowed work entry types', () => {
  const typesByCountry = new Map<number | null, readonly string[]>([
    [null, ['generic']],
    [12, ['country']],
  ]);

  // _compute_allowed_work_entry_type_ids (:169-184). Odoo case:
  // test_allowed_work_entry_types_by_country (work_entry_type_domain.py:51-62).
  test('the company country types win', () => {
    expect(computeAllowedWorkEntryTypeIds({ countryId: 12, typesByCountry })).toEqual(['country']);
  });

  test('without types for the country the generic ones are used', () => {
    expect(computeAllowedWorkEntryTypeIds({ countryId: 99, typesByCountry })).toEqual(['generic']);
    expect(computeAllowedWorkEntryTypeIds({ countryId: null, typesByCountry })).toEqual([
      'generic',
    ]);
  });

  test('without generic types the fallback is empty', () => {
    expect(
      computeAllowedWorkEntryTypeIds({
        countryId: 99,
        typesByCountry: new Map([[12, ['country']]]),
      }),
    ).toEqual([]);
  });
});

describe('worked hours', () => {
  const checkIn = new Date('2024-01-01T08:00:00Z');

  // _compute_worked_hours (:197-208). Odoo cases:
  // test_attendance_checkout_while_employee_archived
  // (tests/test_hr_attendance_process.py:167-177, 8 hours) and
  // test_break_duration_updates_worked_hours (:179-196).
  test('hours are check-out minus check-in minus the break', () => {
    expect(
      computeWorkedHours({
        checkIn,
        checkOut: new Date('2024-01-01T17:00:00Z'),
        hasEmployee: true,
        breakDuration: 0,
      }),
    ).toBe(9);
    expect(
      computeWorkedHours({
        checkIn,
        checkOut: new Date('2024-01-01T17:00:00Z'),
        hasEmployee: true,
        breakDuration: 1,
      }),
    ).toBe(8);
  });

  test('an open attendance has no worked hours', () => {
    expect(
      computeWorkedHours({ checkIn, checkOut: null, hasEmployee: true, breakDuration: 0 }),
    ).toBeNull();
  });

  test('without an employee there are no worked hours', () => {
    expect(
      computeWorkedHours({
        checkIn,
        checkOut: new Date('2024-01-01T17:00:00Z'),
        hasEmployee: false,
        breakDuration: 0,
      }),
    ).toBeNull();
  });
});
