import { describe, expect, test } from 'bun:test';

import type { GoogleCalendarInput } from '../index';
import {
  classifyCalendarsGoogle2Odoo,
  computeCalendarGooglePatchValues,
  computeCalendarGoogleValues,
  computeCalendarOdooValues,
  computeCalendarSyncAction,
  getDeletedCalendars,
  getGooglePath,
  getOdooAccessRole,
  getPrimaryCalendars,
  GOOGLE_TO_ODOO_ACCESS_ROLE,
  quoteGoogleCalendarId,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_calendar.py
// (pinned 67611077d3ee): GOOGLE_TO_ODOO_ACCESS_ROLE :16-23,
// _get_default_calendar_user_values :29-32, _google_values :47-52,
// _google_patch_values :54-55, _sync_calendars_google2odoo :87-123,
// _sync_calendars_odoo2google :125-137, _odoo_values :139-170,
// _get_odoo_access_role :172-190, get_google_path :244-250.
// Cases replayed from test_google_access_roles.py and test_multi_calendar_sync.py
// test_get_google_path_* (:16-33).

function googleCalendar(overrides: Partial<GoogleCalendarInput> = {}): GoogleCalendarInput {
  return {
    id: 'google-id',
    summary: 'Calendar',
    summaryOverride: null,
    accessRole: 'reader',
    primary: false,
    dataOwner: null,
    deleted: false,
    odooId: null,
    ...overrides,
  };
}

describe('access roles', () => {
  test('the Google to Odoo mapping', () => {
    expect(GOOGLE_TO_ODOO_ACCESS_ROLE).toEqual({
      freeBusyReader: 'freeBusyReader',
      reader: 'reader',
      writer: 'writer',
      writerWithoutPrivateAccess: 'writer',
      owner: 'writer',
    });
  });
  test('the primary calendar is owned', () => {
    expect(
      getOdooAccessRole({
        primary: true,
        accessRole: 'reader',
        dataOwner: null,
        userGoogleEmail: 'me@example.com',
      }),
    ).toBe('owner');
  });
  test('a secondary calendar is owned only by its data owner', () => {
    const base = { primary: false, accessRole: 'owner', dataOwner: 'me@example.com' };
    expect(getOdooAccessRole({ ...base, userGoogleEmail: 'me@example.com' })).toBe('owner');
    expect(getOdooAccessRole({ ...base, userGoogleEmail: 'other@example.com' })).toBe('writer');
    expect(getOdooAccessRole({ ...base, dataOwner: null, userGoogleEmail: 'me@example.com' })).toBe(
      'writer',
    );
  });
  test('other roles map or are unknown', () => {
    expect(
      getOdooAccessRole({
        primary: false,
        accessRole: 'writerWithoutPrivateAccess',
        dataOwner: null,
        userGoogleEmail: null,
      }),
    ).toBe('writer');
    expect(
      getOdooAccessRole({
        primary: false,
        accessRole: 'nope',
        dataOwner: null,
        userGoogleEmail: null,
      }),
    ).toBeNull();
  });
});

describe('computeCalendarOdooValues', () => {
  // _odoo_values :139-170.
  test('a new calendar creates a hidden membership', () => {
    const values = computeCalendarOdooValues({
      googleCalendar: googleCalendar({ id: 'g1', summary: 'Cal' }),
      odooCalendar: null,
      currentUserId: 1,
      userGoogleEmail: 'me@example.com',
      existingCalendarUser: null,
    });
    expect(values).toEqual({
      name: 'Cal',
      calendarUserCommand: {
        op: 'create',
        values: {
          userId: 1,
          accessRole: 'reader',
          googleSyncEnabled: false,
          isFilterActive: false,
          isFilterChecked: false,
          name: 'Cal',
        },
      },
      googleId: 'g1',
      calendarDefaultPrivacy: 'members_only',
      isImportPending: true,
    });
  });
  test('an existing membership is updated with the override name', () => {
    const values = computeCalendarOdooValues({
      googleCalendar: googleCalendar({ summaryOverride: 'Override' }),
      odooCalendar: { id: 3, isImportPending: false, calendarUsers: [] },
      currentUserId: 1,
      userGoogleEmail: 'me@example.com',
      existingCalendarUser: { id: 8, userId: 1, accessRole: 'reader', name: 'Old' },
    });
    expect(values.calendarUserCommand).toEqual({
      op: 'update',
      id: 8,
      values: { accessRole: 'reader', name: 'Override' },
    });
    expect(values.isImportPending).toBe(false);
  });
  test('a second owner is demoted to writer', () => {
    const values = computeCalendarOdooValues({
      googleCalendar: googleCalendar({ primary: true, accessRole: 'reader' }),
      odooCalendar: {
        id: 3,
        isImportPending: true,
        calendarUsers: [{ id: 9, userId: 2, accessRole: 'owner', name: null }],
      },
      currentUserId: 1,
      userGoogleEmail: 'me@example.com',
      existingCalendarUser: { id: 8, userId: 1, accessRole: 'reader', name: 'Old' },
    });
    expect(values.calendarUserCommand).toMatchObject({
      op: 'update',
      values: { accessRole: 'writer' },
    });
  });
});

describe('classifyCalendarsGoogle2Odoo', () => {
  // _sync_calendars_google2odoo :87-123.
  test('primary, new, updated and deleted sets', () => {
    expect(
      classifyCalendarsGoogle2Odoo([
        googleCalendar({ id: 'p', primary: true, odooId: 1 }),
        googleCalendar({ id: 'e', odooId: 2 }),
        googleCalendar({ id: 'd', odooId: 3, deleted: true }),
        googleCalendar({ id: 'n' }),
        googleCalendar({ id: 'pn', primary: true }),
      ]),
    ).toEqual({
      primaryIds: ['p', 'pn'],
      newIds: ['n'],
      updatedIds: ['p', 'e'],
      deletedOdooIds: [3],
    });
  });
});

describe('google paths', () => {
  // get_google_path :244-250, replayed from test_multi_calendar_sync.py:16-33.
  test('the own primary is the special primary path', () => {
    expect(getGooglePath({ isPrimary: true, googleId: 'anything' })).toBe('primary');
  });
  test('a secondary calendar quotes its google id', () => {
    expect(getGooglePath({ isPrimary: false, googleId: 'abc@group.calendar.google.com' })).toBe(
      'abc%40group.calendar.google.com',
    );
  });
  test('a shared primary synced by another user uses its google id', () => {
    expect(getGooglePath({ isPrimary: false, googleId: 'attendee-primary' })).toBe(
      'attendee-primary',
    );
  });
  test('no google id is not synchronized', () => {
    expect(getGooglePath({ isPrimary: false, googleId: null })).toBeNull();
  });
  test('Python quote with an empty safe set', () => {
    expect(quoteGoogleCalendarId("a!b(c)d*e'f")).toBe('a%21b%28c%29d%2Ae%27f');
  });
});

describe('computeCalendarSyncAction', () => {
  // _sync_calendars_odoo2google :125-137.
  test('a new secondary calendar is inserted by its owner only', () => {
    const base = { googleId: null, isPrimary: false, ownerId: 1, currentUserId: 1 };
    expect(computeCalendarSyncAction(base)).toBe('insert');
    expect(computeCalendarSyncAction({ ...base, currentUserId: 2 })).toBe('none');
  });
  test('linked or primary calendars are patched', () => {
    expect(
      computeCalendarSyncAction({
        googleId: 'gid',
        isPrimary: false,
        ownerId: 2,
        currentUserId: 1,
      }),
    ).toBe('patch');
    expect(
      computeCalendarSyncAction({ googleId: null, isPrimary: true, ownerId: 2, currentUserId: 1 }),
    ).toBe('patch');
  });
});

describe('calendar google payloads', () => {
  // _google_values :47-52, _google_patch_values :54-55.
  test('the synced field map renames name to summary', () => {
    expect(computeCalendarGoogleValues({ name: 'Cal', other: 1 })).toEqual({ summary: 'Cal' });
  });
  test('the patch sends the display name as summaryOverride', () => {
    expect(computeCalendarGooglePatchValues('Shown')).toEqual({ summaryOverride: 'Shown' });
  });
});

describe('calendar list flags', () => {
  // GoogleCalendar.get_primary :27-28 and get_deleted :24-25.
  test('primary and deleted entries are selected', () => {
    const calendars = [
      googleCalendar({ id: 'a', primary: true }),
      googleCalendar({ id: 'b' }),
      googleCalendar({ id: 'c', deleted: true }),
    ];
    expect(getPrimaryCalendars(calendars).map((calendar) => calendar.id)).toEqual(['a']);
    expect(getDeletedCalendars(calendars).map((calendar) => calendar.id)).toEqual(['c']);
  });
});
