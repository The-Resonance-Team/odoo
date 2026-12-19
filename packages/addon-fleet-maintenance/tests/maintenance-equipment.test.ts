import { describe, expect, test } from 'bun:test';

import {
  DEFAULT_EQUIPMENT_ASSIGN_TO,
  computeAssignmentHandlerValues,
  computeIsAssignedFromFields,
  computeOwnerUserId,
  getAssignFields,
  searchIsAssignedDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/fleet_maintenance/models/maintenance_equipment.py
// (pinned 67611077d3ee): field :10-13, _compute_is_assigned :15-19,
// _get_assign_fields :21-22, owner methods :24-29, handlers :31-39,
// _search_is_assigned :41-48. Base methods:
// odoo-old/addons/maintenance/models/maintenance.py:158-180, 195-197, 231-237.

describe('DEFAULT_EQUIPMENT_ASSIGN_TO (equipment_assign_to, :10-11)', () => {
  test('the selection defaults to vehicle', () => {
    expect(DEFAULT_EQUIPMENT_ASSIGN_TO).toBe('vehicle');
  });
});

describe('getAssignFields (_get_assign_fields, :21-22)', () => {
  test('the base fields gain vehicle_id', () => {
    expect(getAssignFields([])).toEqual(['vehicle_id']);
    expect(getAssignFields(['owner_user_id'])).toEqual(['owner_user_id', 'vehicle_id']);
    expect(getAssignFields(['employee_id', 'department_id'])).toEqual([
      'employee_id',
      'department_id',
      'vehicle_id',
    ]);
  });
});

describe('computeIsAssignedFromFields (_compute_is_assigned, :15-19)', () => {
  test('any set assign field marks the equipment assigned', () => {
    expect(computeIsAssignedFromFields([null, 5n])).toBe(true);
    expect(computeIsAssignedFromFields([3n, null])).toBe(true);
    expect(computeIsAssignedFromFields([null, null])).toBe(false);
    expect(computeIsAssignedFromFields([])).toBe(false);
  });

  test('Python truthiness decides, not presence', () => {
    expect(computeIsAssignedFromFields([0n])).toBe(false);
    expect(computeIsAssignedFromFields([0])).toBe(false);
    expect(computeIsAssignedFromFields([''])).toBe(false);
    expect(computeIsAssignedFromFields(['vehicle'])).toBe(true);
  });
});

describe('computeOwnerUserId (owner methods :24-29, _compute_owner maintenance.py:173-180)', () => {
  const base = {
    ownerUserId: null,
    vehicleManagerUserId: null,
    currentUserId: 9n,
  };

  test('vehicle takes its manager, else the current user', () => {
    expect(
      computeOwnerUserId({
        ...base,
        equipmentAssignTo: 'vehicle',
        vehicleManagerUserId: 7n,
      }),
    ).toBe(7n);
    expect(computeOwnerUserId({ ...base, equipmentAssignTo: 'vehicle' })).toBe(9n);
  });

  test('the manager test is Python or: a zero id falls back', () => {
    expect(
      computeOwnerUserId({
        ...base,
        equipmentAssignTo: 'vehicle',
        vehicleManagerUserId: 0n,
      }),
    ).toBe(9n);
  });

  test('other takes the current user and no selection keeps the stored owner', () => {
    expect(computeOwnerUserId({ ...base, equipmentAssignTo: 'other' })).toBe(9n);
    expect(computeOwnerUserId({ ...base, equipmentAssignTo: null, ownerUserId: 4n })).toBe(4n);
    // The False-key lambda is truthy, so an empty stored owner stays empty and
    // never reaches the current-user fallback.
    expect(computeOwnerUserId({ ...base, equipmentAssignTo: null })).toBeNull();
  });

  test('a selection without a method falls back to the current user', () => {
    expect(
      computeOwnerUserId({
        ...base,
        equipmentAssignTo: 'department',
        vehicleManagerUserId: 7n,
      }),
    ).toBe(9n);
  });
});

describe('computeAssignmentHandlerValues (handlers :31-39, base maintenance.py:167-170)', () => {
  const assignFields = ['owner_user_id', 'vehicle_id'];

  test('vehicle keeps only vehicle_id and clears the other fields', () => {
    expect(
      computeAssignmentHandlerValues({
        equipmentAssignTo: 'vehicle',
        assignFields,
        assignFieldValues: { owner_user_id: 3n, vehicle_id: 5n },
      }),
    ).toEqual({ owner_user_id: false, vehicle_id: 5n });
  });

  test('vehicle with an empty vehicle_id clears every field', () => {
    expect(
      computeAssignmentHandlerValues({
        equipmentAssignTo: 'vehicle',
        assignFields,
        assignFieldValues: { owner_user_id: 3n, vehicle_id: null },
      }),
    ).toEqual({ owner_user_id: false, vehicle_id: false });
  });

  test('other keeps every set field', () => {
    expect(
      computeAssignmentHandlerValues({
        equipmentAssignTo: 'other',
        assignFields,
        assignFieldValues: { owner_user_id: 3n, vehicle_id: null },
      }),
    ).toEqual({ owner_user_id: 3n, vehicle_id: false });
  });

  test('no selection or an unknown selection has no handler', () => {
    expect(
      computeAssignmentHandlerValues({
        equipmentAssignTo: null,
        assignFields,
        assignFieldValues: { owner_user_id: 3n, vehicle_id: 5n },
      }),
    ).toEqual({});
    expect(
      computeAssignmentHandlerValues({
        equipmentAssignTo: 'department',
        assignFields,
        assignFieldValues: { owner_user_id: 3n, vehicle_id: 5n },
      }),
    ).toEqual({});
  });
});

describe('searchIsAssignedDomain (_search_is_assigned, :41-48)', () => {
  test('assigned is the OR of the assign fields set', () => {
    expect(searchIsAssignedDomain('=', true, ['vehicle_id'])).toEqual([
      ['vehicle_id', '!=', false],
    ]);
    expect(searchIsAssignedDomain('=', true, ['owner_user_id', 'vehicle_id'])).toEqual([
      '|',
      ['owner_user_id', '!=', false],
      ['vehicle_id', '!=', false],
    ]);
    // DomainOr iterates every operator before the operands
    // (odoo/orm/domains.py:641-651).
    expect(searchIsAssignedDomain('!=', false, ['a', 'b', 'c'])).toEqual([
      '|',
      '|',
      ['a', '!=', false],
      ['b', '!=', false],
      ['c', '!=', false],
    ]);
  });

  test('unassigned is the AND of the assign fields unset', () => {
    expect(searchIsAssignedDomain('=', false, ['owner_user_id', 'vehicle_id'])).toEqual([
      '&',
      ['owner_user_id', '=', false],
      ['vehicle_id', '=', false],
    ]);
    expect(searchIsAssignedDomain('!=', true, ['owner_user_id', 'vehicle_id'])).toEqual([
      '&',
      ['owner_user_id', '=', false],
      ['vehicle_id', '=', false],
    ]);
  });

  test('another operator is NotImplemented', () => {
    expect(searchIsAssignedDomain('ilike', true, ['vehicle_id'])).toBeNull();
  });
});
