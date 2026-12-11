import { describe, expect, test } from 'bun:test';

import {
  SERIAL_NO_UNIQUE_MESSAGE,
  checkSerialNoUnique,
  computeAssignmentValues,
  computeCategoryOnchange,
  computeEquipmentDisplayName,
  computeIsAssigned,
  computeOwner,
  computeReadGroupCategoryDomain,
  computeTrackLogSubtype,
  searchIsAssignedDomain,
} from '../index';

// Odoo 20 source: odoo-old/addons/maintenance/models/maintenance.py (pinned
// 67611077d3ee), maintenance.equipment at lines 119-237. Odoo cases:
// addons/maintenance/tests/test_maintenance.py
// (test_10_equipment_request_category, test_basic_access_and_new_equipment)
// and addons/maintenance/tests/test_maintenance_multicompany.py
// (test_00_equipment_multicompany_user).

describe('computeEquipmentDisplayName (_compute_display_name, :126-131)', () => {
  test('a serial number is appended after a slash', () => {
    // test_10_equipment_request_category creates the monitor with
    // serial_no 'MT/127/18291015'.
    expect(
      computeEquipmentDisplayName({ name: 'Samsung Monitor', serialNo: 'MT/127/18291015' }),
    ).toBe('Samsung Monitor/MT/127/18291015');
  });

  test('without a serial number the name is the display name', () => {
    expect(computeEquipmentDisplayName({ name: 'Acer Laptop', serialNo: null })).toBe(
      'Acer Laptop',
    );
  });

  test('a serial number with an empty name keeps the slash', () => {
    expect(computeEquipmentDisplayName({ name: null, serialNo: 'X1' })).toBe('/X1');
  });
});

describe('computeOwner (_compute_owner, :173-180)', () => {
  test('the default selection keeps the current owner', () => {
    expect(computeOwner({ equipmentAssignTo: null, ownerUserId: 4n, currentUserId: 9n })).toBe(4n);
  });

  test('assigning to other uses the current user', () => {
    expect(computeOwner({ equipmentAssignTo: 'other', ownerUserId: 4n, currentUserId: 9n })).toBe(
      9n,
    );
  });

  test('the owner may be empty', () => {
    expect(
      computeOwner({ equipmentAssignTo: null, ownerUserId: null, currentUserId: 9n }),
    ).toBeNull();
  });
});

describe('computeAssignmentValues (_compute_equipment_assignment_fields, :183-192)', () => {
  test('assigning to other stamps today and keeps set fields', () => {
    expect(
      computeAssignmentValues({
        equipmentAssignTo: 'other',
        assignFieldValues: { employee_id: 5n, department_id: null },
        today: '2026-01-05',
      }),
    ).toEqual({ employee_id: 5n, department_id: false, assign_date: '2026-01-05' });
  });

  test('the default selection has no handler', () => {
    expect(computeAssignmentValues({ equipmentAssignTo: null, today: '2026-01-05' })).toEqual({});
  });
});

describe('computeIsAssigned (_compute_is_assigned, :195-197)', () => {
  test('an owner means assigned', () => {
    expect(computeIsAssigned(4n)).toBe(true);
    expect(computeIsAssigned(null)).toBe(false);
  });
});

describe('computeCategoryOnchange (_onchange_category_id, :200-201)', () => {
  test('the category technician is copied', () => {
    expect(computeCategoryOnchange(8n)).toBe(8n);
    expect(computeCategoryOnchange(null)).toBeNull();
  });
});

describe('checkSerialNoUnique (_serial_no constraint, :203-206)', () => {
  test('an equal serial number conflicts', () => {
    expect(checkSerialNoUnique('MT/127', ['MT/127'])).toBe(SERIAL_NO_UNIQUE_MESSAGE);
  });

  test('a different or unset serial number passes', () => {
    expect(checkSerialNoUnique('MT/127', ['MT/128'])).toBeNull();
    expect(checkSerialNoUnique(null, [null, 'MT/127'])).toBeNull();
  });

  test('the empty string is a value, as Odoo stores it', () => {
    expect(checkSerialNoUnique('', [''])).toBe(SERIAL_NO_UNIQUE_MESSAGE);
  });
});

describe('computeReadGroupCategoryDomain (_read_group_category_ids, :222-229)', () => {
  test('a superuser has no company restriction', () => {
    expect(computeReadGroupCategoryDomain({ su: true, companyIds: [1n, 2n] })).toEqual([]);
  });

  test('other users are restricted to the allowed companies', () => {
    // test_00_equipment_multicompany_user: the user sees 2 categories, the
    // equipment manager with both companies sees 3.
    expect(computeReadGroupCategoryDomain({ su: false, companyIds: [2n] })).toEqual([
      ['company_id', 'in', [2n]],
    ]);
  });
});

describe('searchIsAssignedDomain (_search_is_assigned, :231-237)', () => {
  test('a positive search tests the owner against False', () => {
    expect(searchIsAssignedDomain('=', true)).toEqual([['owner_user_id', '!=', false]]);
    expect(searchIsAssignedDomain('!=', false)).toEqual([['owner_user_id', '!=', false]]);
  });

  test('a negative search tests the owner against False the other way', () => {
    expect(searchIsAssignedDomain('=', false)).toEqual([['owner_user_id', '=', false]]);
    expect(searchIsAssignedDomain('!=', true)).toEqual([['owner_user_id', '=', false]]);
  });

  test('other operators are NotImplemented', () => {
    expect(searchIsAssignedDomain('ilike', true)).toBeNull();
  });
});

describe('computeTrackLogSubtype (_track_log_get_default_subtype, :119-123)', () => {
  const base = { assignSubtypeId: 31n, defaultSubtypeId: null };

  test('an owner change on an owned equipment uses the assignment subtype', () => {
    expect(
      computeTrackLogSubtype({
        ...base,
        trackInitValues: ['owner_user_id', 'name'],
        ownerUserId: 4n,
      }),
    ).toBe(31n);
  });

  test('a missing owner or a different tracked field keeps the default', () => {
    expect(
      computeTrackLogSubtype({ ...base, trackInitValues: ['owner_user_id'], ownerUserId: null }),
    ).toBeNull();
    expect(
      computeTrackLogSubtype({ ...base, trackInitValues: ['name'], ownerUserId: 4n }),
    ).toBeNull();
  });
});
