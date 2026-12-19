import { describe, expect, test } from 'bun:test';

import type { CalendarChangeInput, SyncRecordState } from '../index';
import {
  checkValuesToSync,
  classifyOdoo2Google,
  computeArchiveValues,
  computeNeedSyncWrite,
  computeRemoveSyncIdValues,
  computeUpdateFutureEventsValues,
  getEventOwner,
  getEventUser,
  getGoogleCalendarPath,
  getPostSyncValues,
  GOOGLE_SYNCED_FIELDS,
  planAlldayRecurrencesEdgeCase,
  planCalendarChange,
  shouldApplyGoogleUpdate,
  shouldBeSynced,
} from '../index';

// Odoo 20 sources: odoo-old/addons/google_calendar/models/calendar_event.py
//   _get_google_synced_fields :57-60, _check_values_to_sync :80-85,
//   _get_update_future_events_values :87-91, _get_remove_sync_id_values :93-97,
//   _get_archive_values :99-102, _get_event_user :452-456, _get_event_owner
//   :461-463, _should_be_synced :465-476
// and models/google_event_sync.py need_sync write :34-40, _handle_calendar_change
// :96-113, _handle_allday_recurrences_edge_case :142-152, _get_post_sync_values
// :154-160, _sync_odoo2google :162-195, _sync_google2odoo :201-257,
// _get_google_calendar_path :487-491.

describe('synced fields and values', () => {
  test('the synced field set is the Odoo one', () => {
    expect([...GOOGLE_SYNCED_FIELDS].sort()).toEqual(
      [
        'name',
        'description',
        'allday',
        'start',
        'date_end',
        'stop',
        'calendar_id',
        'attendee_ids',
        'alarm_ids',
        'location',
        'privacy',
        'active',
        'show_as',
        'videocall_location',
      ].sort(),
    );
    expect(GOOGLE_SYNCED_FIELDS.has('google_id')).toBe(false);
  });
  test('checkValuesToSync finds an intersecting key', () => {
    expect(checkValuesToSync({ name: 'x', other: 1 })).toBe(true);
    expect(checkValuesToSync({ other: 1 })).toBe(false);
    expect(checkValuesToSync({ other: 1 }, new Set(['other']))).toBe(true);
  });
  test('computeNeedSyncWrite marks synced writes unless stopped or explicit', () => {
    expect(computeNeedSyncWrite({ name: 'x' }, GOOGLE_SYNCED_FIELDS, false)).toEqual({
      name: 'x',
      need_sync: true,
    });
    expect(computeNeedSyncWrite({ name: 'x' }, GOOGLE_SYNCED_FIELDS, true)).toEqual({ name: 'x' });
    expect(
      computeNeedSyncWrite({ name: 'x', need_sync: false }, GOOGLE_SYNCED_FIELDS, false),
    ).toEqual({ name: 'x', need_sync: false });
    expect(computeNeedSyncWrite({ other: 1 }, GOOGLE_SYNCED_FIELDS, false)).toEqual({ other: 1 });
  });
  test('the recurrence update helpers force their values', () => {
    expect(computeUpdateFutureEventsValues({ a: 1 })).toEqual({ a: 1, need_sync: false });
    expect(computeRemoveSyncIdValues({ a: 1 })).toEqual({ a: 1, google_id: false });
    expect(computeArchiveValues({ a: 1 })).toEqual({ a: 1, need_sync: false });
  });
});

describe('user and owner resolution', () => {
  test('the event user is the organizer with a token, else the current user', () => {
    expect(getEventUser({ userId: 5, userHasGoogleToken: true, currentUserId: 1 })).toBe(5);
    expect(getEventUser({ userId: 5, userHasGoogleToken: false, currentUserId: 1 })).toBe(1);
    expect(getEventUser({ userId: null, userHasGoogleToken: true, currentUserId: 1 })).toBe(1);
  });
  test('the calendar owner wins only when there is a calendar', () => {
    expect(getEventOwner(true, 7, 5)).toBe(7);
    expect(getEventOwner(true, null, 5)).toBeNull();
    expect(getEventOwner(false, 7, 5)).toBe(5);
  });
});

describe('shouldBeSynced', () => {
  // _should_be_synced :465-476.
  const calendar = {
    hasReadAccess: true,
    calendarUserGoogleSyncEnabled: true,
    hasOwnerWithGoogleSyncEnabled: false,
  };
  test('a draft without google id waits', () => {
    expect(shouldBeSynced({ needSync: true, isDraft: true, googleId: null, calendar })).toBe(false);
    expect(shouldBeSynced({ needSync: true, isDraft: true, googleId: 'gid', calendar })).toBe(true);
  });
  test('the calendar needs a synced user or owner', () => {
    expect(
      shouldBeSynced({
        needSync: true,
        isDraft: false,
        googleId: null,
        calendar: {
          ...calendar,
          calendarUserGoogleSyncEnabled: false,
          hasOwnerWithGoogleSyncEnabled: true,
        },
      }),
    ).toBe(true);
    expect(
      shouldBeSynced({
        needSync: true,
        isDraft: false,
        googleId: null,
        calendar: { ...calendar, calendarUserGoogleSyncEnabled: false },
      }),
    ).toBe(false);
  });
  test('without a calendar need_sync decides', () => {
    expect(shouldBeSynced({ needSync: true, isDraft: false, googleId: null, calendar: null })).toBe(
      true,
    );
    expect(
      shouldBeSynced({ needSync: false, isDraft: false, googleId: null, calendar: null }),
    ).toBe(false);
  });
});

describe('google paths and post-sync values', () => {
  // _get_google_calendar_path :487-491, _get_post_sync_values :154-160.
  test('an event without calendar syncs to primary', () => {
    expect(getGoogleCalendarPath(false, null)).toBe('primary');
  });
  test('an event in a calendar keeps its path, even null', () => {
    expect(getGoogleCalendarPath(true, 'abc')).toBe('abc');
    expect(getGoogleCalendarPath(true, null)).toBeNull();
  });
  test('the post sync write stores the google id', () => {
    expect(getPostSyncValues('gid')).toEqual({ googleId: 'gid', needSync: false });
  });
});

describe('classifyOdoo2Google', () => {
  // _sync_odoo2google :162-195, replayed from test_inactive_event
  // (test_sync_odoo2google.py:220-247) and test_draft_event_synced_only_once_confirmed
  // (:761-781).
  const record = (overrides: Partial<SyncRecordState>): SyncRecordState => ({
    id: 1,
    active: true,
    googleId: null,
    needSync: false,
    isDraft: false,
    ...overrides,
  });
  test('active records are updated or inserted, archived pending ones deleted', () => {
    const plan = classifyOdoo2Google([
      record({ id: 1, googleId: 'gid' }),
      record({ id: 2 }),
      record({ id: 3, isDraft: true }),
      record({ id: 4, active: false, googleId: 'gid2', needSync: true }),
      record({ id: 5, active: false, googleId: 'gid3', needSync: false }),
      record({ id: 6, active: false }),
    ]);
    expect(plan).toEqual({ deleteIds: [4], updatedIds: [1], newIds: [2] });
  });
});

describe('shouldApplyGoogleUpdate', () => {
  // _sync_google2odoo last updated wins :231-257.
  test('a newer or equal Google update wins, an older one loses', () => {
    const writeDate = new Date('2020-01-13T16:55:00Z');
    expect(shouldApplyGoogleUpdate('2020-01-13T16:55:01Z', writeDate)).toBe(true);
    expect(shouldApplyGoogleUpdate('2020-01-13T16:55:00Z', writeDate)).toBe(true);
    expect(shouldApplyGoogleUpdate('2020-01-13T16:54:59Z', writeDate)).toBe(false);
  });
  test('a missing Odoo write date forces the update', () => {
    expect(shouldApplyGoogleUpdate('2020-01-13T16:55:00Z', null)).toBe(true);
  });
});

describe('planAlldayRecurrencesEdgeCase', () => {
  // _handle_allday_recurrences_edge_case :142-152, replayed from
  // test_allday_duplicated_first_event_in_recurrence (test_sync_odoo2google.py:880).
  const record = (overrides = {}) => ({
    id: 1,
    needSync: true,
    allday: true,
    recurrency: true,
    recurrenceId: null as number | null,
    ...overrides,
  });
  test('an all-day recurring event created without sync is skipped', () => {
    expect(planAlldayRecurrencesEdgeCase([record()], [{ need_sync: false }])).toEqual([1]);
  });
  test('a normal creation or an attached recurrence is not skipped', () => {
    expect(planAlldayRecurrencesEdgeCase([record()], [{ need_sync: true }])).toEqual([]);
    expect(planAlldayRecurrencesEdgeCase([record()], [])).toEqual([]);
    expect(
      planAlldayRecurrencesEdgeCase([record({ recurrenceId: 3 })], [{ need_sync: false }]),
    ).toEqual([]);
    expect(
      planAlldayRecurrencesEdgeCase([record({ needSync: false })], [{ need_sync: false }]),
    ).toEqual([]);
  });
});

describe('planCalendarChange', () => {
  // _handle_calendar_change :96-113.
  const base: CalendarChangeInput = {
    hasCalendar: true,
    googleId: 'gid',
    eventOwnerId: 1,
    newCalendarId: 20,
    ownerSyncedCalendarIds: [10, 20],
    lastGoogleCalendarSyncPath: null,
    currentCalendarPath: 'cal-10',
    syncStatus: 'sync_active',
  };
  test('the guards skip an incomplete event', () => {
    expect(planCalendarChange({ ...base, hasCalendar: false })).toEqual({ kind: 'none' });
    expect(planCalendarChange({ ...base, googleId: null })).toEqual({ kind: 'none' });
    expect(planCalendarChange({ ...base, eventOwnerId: null })).toEqual({ kind: 'none' });
  });
  test('moving to another synced calendar remembers the source once', () => {
    expect(planCalendarChange(base)).toEqual({
      kind: 'remember-source',
      lastGoogleCalendarSyncPath: 'cal-10',
    });
    expect(planCalendarChange({ ...base, lastGoogleCalendarSyncPath: 'cal-9' })).toEqual({
      kind: 'none',
    });
  });
  test('moving elsewhere deletes the Google event when sync is active', () => {
    expect(
      planCalendarChange({ ...base, newCalendarId: 99, ownerSyncedCalendarIds: [10] }),
    ).toEqual({
      kind: 'delete',
      calendarPath: 'cal-10',
      googleId: 'gid',
      clearGoogleId: true,
      clearLastPath: true,
      needSync: true,
    });
    expect(
      planCalendarChange({
        ...base,
        newCalendarId: 99,
        ownerSyncedCalendarIds: [10],
        syncStatus: 'sync_paused',
      }),
    ).toEqual({ kind: 'none' });
  });
});
