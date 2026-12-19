import { describe, expect, test } from 'bun:test';

import {
  ALARM_IDS_SYNC_LIMIT_MESSAGE,
  computeUserCanEdit,
  computeVideocallSource,
  isPrivateEventBlockedForReader,
  MODIFY_EVENT_PERMISSION_ERROR,
  planEventCancel,
  planModifyEventPermission,
  shouldWarnAlarmIdsSyncLimit,
  skipSendMailStatusUpdate,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_event.py
//   MEET_ROUTE :19, _compute_videocall_source :45-48, _compute_user_can_edit
//   :50-55, _check_alarm_ids_sync_limit :121-129, _check_modify_event_permission
//   :131-147, _skip_send_mail_status_update :149-154, _cancel :443-450,
//   _check_private_event_conditions :478-483. Cases replayed from
//   test_google_access_roles.py test_members_only_google_roles and
//   test_sync_odoo2google_mail.py test_alarm_ids_sync_limit_message :27.

describe('computeVideocallSource', () => {
  // _compute_videocall_source :45-48.
  test('only a Meet route selects google_meet', () => {
    expect(computeVideocallSource('https://meet.google.com/abc')).toBe('google_meet');
    expect(computeVideocallSource('https://zoom.us/j/1')).toBeNull();
    expect(computeVideocallSource(null)).toBeNull();
  });
});

describe('computeUserCanEdit', () => {
  // _compute_user_can_edit :50-55.
  test('readers and free/busy readers cannot edit', () => {
    expect(computeUserCanEdit(true, 'reader')).toBe(false);
    expect(computeUserCanEdit(true, 'freeBusyReader')).toBe(false);
    expect(computeUserCanEdit(true, 'owner')).toBe(true);
    expect(computeUserCanEdit(false, 'writer')).toBe(false);
    expect(computeUserCanEdit(true, null)).toBe(true);
  });
});

describe('shouldWarnAlarmIdsSyncLimit', () => {
  // _check_alarm_ids_sync_limit :121-129, replayed from test_sync_odoo2google_mail.py:27.
  test('more than five alarms on a synced event warns', () => {
    expect(shouldWarnAlarmIdsSyncLimit(6, true)).toBe(true);
    expect(shouldWarnAlarmIdsSyncLimit(5, true)).toBe(false);
    expect(shouldWarnAlarmIdsSyncLimit(6, false)).toBe(false);
    expect(ALARM_IDS_SYNC_LIMIT_MESSAGE).toBe(
      'This event has more than 5 reminders, only the first 5 will be synced to Google Calendar.',
    );
  });
});

describe('planModifyEventPermission', () => {
  // _check_modify_event_permission :131-147.
  const base = {
    values: { name: 'new name' } as Record<string, unknown>,
    skipEventPermission: false,
    guestsReadonly: true,
    eventUserId: 2,
    currentUserId: 1,
  };
  test('a guest-readonly event is only written by its organizer', () => {
    expect(planModifyEventPermission(base)).toEqual({
      allowed: false,
      error: MODIFY_EVENT_PERMISSION_ERROR,
    });
    expect(planModifyEventPermission({ ...base, eventUserId: 1 })).toEqual({
      allowed: true,
      error: null,
    });
    expect(planModifyEventPermission({ ...base, guestsReadonly: false })).toEqual({
      allowed: true,
      error: null,
    });
  });
  test('sync restart, account reset, non-synced writes and archiving skip the check', () => {
    for (const overrides of [
      { values: { need_sync: true } },
      { skipEventPermission: true },
      { values: { other: 1 } },
      { values: { active: false } },
    ]) {
      expect(planModifyEventPermission({ ...base, ...overrides })).toEqual({
        allowed: true,
        error: null,
      });
    }
  });
});

describe('skipSendMailStatusUpdate', () => {
  // _skip_send_mail_status_update :149-154.
  test('a synced user with a valid token skips the mail', () => {
    expect(
      skipSendMailStatusUpdate({
        isGoogleSynced: true,
        isGoogleCalendarValid: true,
        baseSkip: false,
      }),
    ).toBe(true);
    expect(
      skipSendMailStatusUpdate({
        isGoogleSynced: true,
        isGoogleCalendarValid: false,
        baseSkip: false,
      }),
    ).toBe(false);
    expect(
      skipSendMailStatusUpdate({
        isGoogleSynced: false,
        isGoogleCalendarValid: false,
        baseSkip: true,
      }),
    ).toBe(true);
  });
});

describe('planEventCancel', () => {
  // _cancel :443-450.
  test('the owner cancels the event', () => {
    expect(
      planEventCancel({
        eventUserId: 1,
        currentUserId: 1,
        attendeePartnerIds: [1, 2],
        currentPartnerId: 1,
      }),
    ).toEqual({ cancelEvent: true, declinePartnerIds: [] });
  });
  test('another attendee is declined', () => {
    expect(
      planEventCancel({
        eventUserId: 2,
        currentUserId: 1,
        attendeePartnerIds: [1, 3],
        currentPartnerId: 3,
      }),
    ).toEqual({ cancelEvent: false, declinePartnerIds: [3] });
  });
});

describe('isPrivateEventBlockedForReader', () => {
  // _check_private_event_conditions :478-483, replayed from
  // test_google_access_roles.py test_members_only_google_roles.
  test('a members-only event is hidden from a reader', () => {
    expect(isPrivateEventBlockedForReader('members_only', 'reader')).toBe(true);
    expect(isPrivateEventBlockedForReader('members_only', 'freeBusyReader')).toBe(false);
    expect(isPrivateEventBlockedForReader('members_only', 'writer')).toBe(false);
    expect(isPrivateEventBlockedForReader('private', 'reader')).toBe(false);
    expect(isPrivateEventBlockedForReader('members_only', null)).toBe(false);
  });
});
