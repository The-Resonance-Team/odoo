import { describe, expect, test } from 'bun:test';

import {
  computeCalendarUserCreateValues,
  computeCalendarUserFilters,
  computeDefaultCalendarUserValues,
  getCalendarUserWritableFields,
  getPublicWritableFields,
  planCalendarUserWrite,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_user.py
//   create :20-24, write :26-33, _get_writeable_fields :35-37,
//   _compute_filters :39-45
// and models/calendar_calendar.py _get_default_calendar_user_values :29-32,
// _get_public_writable_fields :252-256 (pinned 67611077d3ee).

describe('calendar user values', () => {
  test('sync is enabled when the user has a Google token', () => {
    expect(computeDefaultCalendarUserValues({ user_id: 1 }, true)).toEqual({
      user_id: 1,
      google_sync_enabled: true,
    });
    expect(computeDefaultCalendarUserValues({ user_id: 1 }, false)).toEqual({
      user_id: 1,
      google_sync_enabled: false,
    });
  });
  test('a primary membership enables sync unless given', () => {
    expect(computeCalendarUserCreateValues({ is_primary: true })).toEqual({
      is_primary: true,
      google_sync_enabled: true,
    });
    expect(
      computeCalendarUserCreateValues({ is_primary: true, google_sync_enabled: false }),
    ).toEqual({ is_primary: true, google_sync_enabled: false });
    expect(computeCalendarUserCreateValues({ is_primary: false })).toEqual({ is_primary: false });
  });
  test('enabling sync clears the import pending flag', () => {
    expect(planCalendarUserWrite({ google_sync_enabled: true })).toEqual({
      clearImportPending: true,
    });
    expect(planCalendarUserWrite({ google_sync_enabled: false })).toEqual({
      clearImportPending: false,
    });
    expect(planCalendarUserWrite({})).toEqual({ clearImportPending: false });
  });
  test('enabling sync shows and checks the filter', () => {
    expect(computeCalendarUserFilters(true)).toEqual({
      isFilterActive: true,
      isFilterChecked: true,
    });
    expect(computeCalendarUserFilters(false)).toEqual({
      isFilterActive: false,
      isFilterChecked: false,
    });
  });
  test('the writable field sets add the Google toggles', () => {
    expect([...getCalendarUserWritableFields(new Set(['name']))].sort()).toEqual([
      'google_sync_enabled',
      'name',
    ]);
    expect([...getPublicWritableFields(new Set(['name']))].sort()).toEqual([
      'google_sync_enabled',
      'is_import_pending',
      'name',
    ]);
  });
});
