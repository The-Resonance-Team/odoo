import { describe, expect, test } from 'bun:test';

import {
  computeAssignmentHandlerValues,
  computeIsAssignedFromFields,
  computeOwnerUserId,
  getAssignFields,
  getTrackLogDefaultSubtypeId,
  searchIsAssignedDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_maintenance/models/equipment.py
//   _compute_is_assigned :18-22, _track_log_get_default_subtype :54-58,
//   _get_assign_fields :60-61, owner methods :63-69, handlers :71-83,
//   _search_is_assigned :85-92.

describe('getAssignFields (_get_assign_fields, :60-61)', () => {
  test('the base fields gain employee and department', () => {
    expect(getAssignFields([])).toEqual(['employee_id', 'department_id']);
    expect(getAssignFields(['owner_user_id'])).toEqual([
      'owner_user_id',
      'employee_id',
      'department_id',
    ]);
  });
});

describe('computeIsAssignedFromFields (_compute_is_assigned, :18-22)', () => {
  test('any set assign field marks it assigned', () => {
    expect(computeIsAssignedFromFields([1n, null])).toBe(true);
    expect(computeIsAssignedFromFields([null, 2n])).toBe(true);
    expect(computeIsAssignedFromFields([null, null])).toBe(false);
  });
});

describe('computeOwnerUserId (owner methods, :63-69)', () => {
  const base = {
    ownerUserId: null,
    employeeUserId: null,
    departmentManagerUserId: null,
    currentUserId: 3n,
  };
  test('employee and department choose their user, else the current one', () => {
    expect(
      computeOwnerUserId({
        ...base,
        equipmentAssignTo: 'employee',
        employeeUserId: 7n,
      }),
    ).toBe(7n);
    expect(
      computeOwnerUserId({
        ...base,
        equipmentAssignTo: 'employee',
      }),
    ).toBe(3n);
    expect(
      computeOwnerUserId({
        ...base,
        equipmentAssignTo: 'department',
        departmentManagerUserId: 9n,
      }),
    ).toBe(9n);
  });

  test('other takes the current user and no selection keeps the stored owner', () => {
    expect(computeOwnerUserId({ ...base, equipmentAssignTo: 'other' })).toBe(3n);
    expect(computeOwnerUserId({ ...base, equipmentAssignTo: null, ownerUserId: 5n })).toBe(5n);
    // A lambda is truthy, so Odoo assigns the empty owner unchanged and never
    // reaches the current-user fallback (maintenance.py:172-180).
    expect(computeOwnerUserId({ ...base, equipmentAssignTo: null })).toBeNull();
  });
});

describe('computeAssignmentHandlerValues (handlers, :71-83)', () => {
  const fields = { employee_id: 4n, department_id: 5n };
  test('employee keeps only employee_id, department only department_id', () => {
    expect(
      computeAssignmentHandlerValues({ equipmentAssignTo: 'employee', assignFieldValues: fields }),
    ).toEqual({ employee_id: 4n, department_id: false });
    expect(
      computeAssignmentHandlerValues({
        equipmentAssignTo: 'department',
        assignFieldValues: fields,
      }),
    ).toEqual({ employee_id: false, department_id: 5n });
  });

  test('other keeps the set fields', () => {
    expect(
      computeAssignmentHandlerValues({
        equipmentAssignTo: 'other',
        assignFieldValues: { employee_id: 4n, department_id: null },
      }),
    ).toEqual({ employee_id: 4n, department_id: false });
  });
});

describe('getTrackLogDefaultSubtypeId (_track_log_get_default_subtype, :54-58)', () => {
  const base = {
    trackInitValues: [],
    employeeId: null,
    departmentId: null,
    assignSubtypeId: 1n,
    defaultSubtypeId: 2n,
  };
  test('an employee or department change on an assigned equipment uses the assignment subtype', () => {
    expect(
      getTrackLogDefaultSubtypeId({
        ...base,
        trackInitValues: ['employee_id'],
        employeeId: 4n,
      }),
    ).toBe(1n);
    expect(
      getTrackLogDefaultSubtypeId({
        ...base,
        trackInitValues: ['department_id'],
        departmentId: 5n,
      }),
    ).toBe(1n);
  });

  test('otherwise the thread default is used', () => {
    expect(getTrackLogDefaultSubtypeId({ ...base, trackInitValues: ['employee_id'] })).toBe(2n);
    expect(getTrackLogDefaultSubtypeId(base)).toBe(2n);
  });
});

describe('searchIsAssignedDomain (_search_is_assigned, :85-92)', () => {
  const fields = ['employee_id', 'department_id'];
  test('assigned is the prefixed OR of the fields set', () => {
    expect(searchIsAssignedDomain('=', true, fields)).toEqual([
      '|',
      ['employee_id', '!=', false],
      ['department_id', '!=', false],
    ]);
    expect(searchIsAssignedDomain('!=', false, fields)).toEqual([
      '|',
      ['employee_id', '!=', false],
      ['department_id', '!=', false],
    ]);
  });

  test('unassigned is their AND', () => {
    expect(searchIsAssignedDomain('=', false, fields)).toEqual([
      ['employee_id', '=', false],
      ['department_id', '=', false],
    ]);
  });

  test('another operator or value is NotImplemented', () => {
    expect(searchIsAssignedDomain('ilike', true, fields)).toBeNull();
  });
});
