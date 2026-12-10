import { describe, expect, test } from 'bun:test';

import { computeAllowedWorkEntryTypeIds, selectDefaultWorkEntryType } from '../index';
import type { SelectableWorkEntryType } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave.py
//   default_get :70-102, _compute_allowed_work_entry_type_ids :297-310.
// Odoo cases: addons/hr_holidays/tests/test_leave_requests.py:1856-1902
// (test_get_default_work_entry_type) and :3579-3627
// (test_unselectable_type_hidden_from_allowed_for_non_manager).

const typeOf = (overrides: Partial<SelectableWorkEntryType>): SelectableWorkEntryType => ({
  id: 1n,
  countryId: null,
  timeOffSelectable: true,
  ...overrides,
});

describe('computeAllowedWorkEntryTypeIds (_compute_allowed_work_entry_type_ids, :297-310)', () => {
  const types = [
    typeOf({ id: 1n, countryId: 1n }),
    typeOf({ id: 2n, countryId: 1n, timeOffSelectable: false }),
    typeOf({ id: 3n }),
    typeOf({ id: 4n, countryId: 2n }),
  ];

  test('a manager sees unselectable types, a regular user does not', () => {
    // Odoo test_unselectable_type_hidden_from_allowed_for_non_manager.
    expect(
      computeAllowedWorkEntryTypeIds({
        companyCountryId: 1n,
        isTimeOffManager: true,
        types,
      }),
    ).toEqual([1n, 2n]);
    expect(
      computeAllowedWorkEntryTypeIds({
        companyCountryId: 1n,
        isTimeOffManager: false,
        types,
      }),
    ).toEqual([1n]);
  });

  test('the company country types win over the generic ones', () => {
    expect(
      computeAllowedWorkEntryTypeIds({ companyCountryId: 2n, isTimeOffManager: false, types }),
    ).toEqual([4n]);
  });

  test('without a country, or when it has no type, the generic ones are kept', () => {
    expect(
      computeAllowedWorkEntryTypeIds({ companyCountryId: null, isTimeOffManager: false, types }),
    ).toEqual([3n]);
    expect(
      computeAllowedWorkEntryTypeIds({ companyCountryId: 5n, isTimeOffManager: false, types }),
    ).toEqual([3n]);
  });

  test('the input order is kept', () => {
    expect(
      computeAllowedWorkEntryTypeIds({
        companyCountryId: null,
        isTimeOffManager: true,
        types: [typeOf({ id: 9n }), typeOf({ id: 8n })],
      }),
    ).toEqual([9n, 8n]);
  });
});

describe('selectDefaultWorkEntryType (default_get, :74-95)', () => {
  const halfDay = { id: 10n, requestUnit: 'half_day' as const };
  const hour = { id: 11n, requestUnit: 'hour' as const };

  test('case 1: an hourly request prefers an hourly type', () => {
    // Odoo test_get_default_work_entry_type, first case.
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeInFields: true,
        currentWorkEntryTypeId: null,
        requestUnit: 'hour',
        workEntryTypes: [halfDay, hour],
      }),
    ).toBe(11n);
  });

  test('case 2: without an hourly type the first one is taken', () => {
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeInFields: true,
        currentWorkEntryTypeId: null,
        requestUnit: 'hour',
        workEntryTypes: [halfDay],
      }),
    ).toBe(10n);
  });

  test('case 3: no type selects none', () => {
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeInFields: true,
        currentWorkEntryTypeId: null,
        requestUnit: 'hour',
        workEntryTypes: [],
      }),
    ).toBeNull();
  });

  test('a non-hourly request takes the first type', () => {
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeInFields: true,
        currentWorkEntryTypeId: null,
        requestUnit: 'day',
        workEntryTypes: [halfDay, hour],
      }),
    ).toBe(10n);
    // An absent request unit is not hour either.
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeInFields: true,
        currentWorkEntryTypeId: null,
        workEntryTypes: [halfDay, hour],
      }),
    ).toBe(10n);
  });

  test('the context flag, the requested fields and an existing default guard the selection', () => {
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeDisplayName: false,
        workEntryTypeInFields: true,
        currentWorkEntryTypeId: null,
        requestUnit: 'hour',
        workEntryTypes: [hour],
      }),
    ).toBeNull();
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeInFields: false,
        currentWorkEntryTypeId: null,
        requestUnit: 'hour',
        workEntryTypes: [hour],
      }),
    ).toBeNull();
    expect(
      selectDefaultWorkEntryType({
        workEntryTypeInFields: true,
        currentWorkEntryTypeId: 5n,
        requestUnit: 'hour',
        workEntryTypes: [hour],
      }),
    ).toBe(5n);
  });
});
