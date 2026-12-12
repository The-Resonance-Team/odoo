import { describe, expect, test } from 'bun:test';
import {
  computeNewInvitedAttendees,
  computeSkipSendMailStatusUpdate,
  computeTrackLogDefaultSubtype,
  planAttendeeCommands,
} from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_event.py
// (pinned 67611077d3ee). Odoo cases:
// odoo-old/addons/calendar/tests/test_attendees.py
// (test_attendee_removed, test_attendee_added_write) and
// test_event_notifications.py (test_message_invite).

describe('planAttendeeCommands', () => {
  // _attendees_values (:1311-1349).
  const existingPartnerIds = [1n, 2n];
  const existingAttendees = [
    { attendeeId: 10n, partnerId: 1n },
    { attendeeId: 11n, partnerId: 2n },
  ];

  test('a plain id list is a set command', () => {
    expect(planAttendeeCommands([2n, 3n], existingPartnerIds, existingAttendees)).toEqual({
      unlinkAttendeeIds: [10n],
      createPartnerIds: [3n],
    });
  });

  test('a link command adds only a partner not already on the event', () => {
    expect(
      planAttendeeCommands(
        [
          [4, 1n],
          [4, 5n],
        ],
        existingPartnerIds,
        existingAttendees,
      ),
    ).toEqual({ unlinkAttendeeIds: [], createPartnerIds: [5n] });
  });

  test('an unlink command removes its partner attendee', () => {
    // test_attendee_removed: removing a partner removes the attendee.
    expect(planAttendeeCommands([[3, 1n]], existingPartnerIds, existingAttendees)).toEqual({
      unlinkAttendeeIds: [10n],
      createPartnerIds: [],
    });
  });

  test('a delete command removes its partner attendee', () => {
    expect(planAttendeeCommands([[2, 2n]], existingPartnerIds, existingAttendees)).toEqual({
      unlinkAttendeeIds: [11n],
      createPartnerIds: [],
    });
  });

  test('a set command removes absent partners and adds new ones', () => {
    expect(planAttendeeCommands([[6, 0, [1n, 4n]]], existingPartnerIds, existingAttendees)).toEqual(
      {
        unlinkAttendeeIds: [11n],
        createPartnerIds: [4n],
      },
    );
  });

  test('create and write commands are not supported and ignored', () => {
    expect(
      planAttendeeCommands(
        [
          [0, 0, { partner_id: 7n }],
          [1, 8n, { partner_id: 9n }],
        ],
        existingPartnerIds,
        existingAttendees,
      ),
    ).toEqual({ unlinkAttendeeIds: [], createPartnerIds: [] });
  });

  test('no commands plans nothing', () => {
    expect(planAttendeeCommands([], existingPartnerIds, existingAttendees)).toEqual({
      unlinkAttendeeIds: [],
      createPartnerIds: [],
    });
    expect(planAttendeeCommands(null, existingPartnerIds, existingAttendees)).toEqual({
      unlinkAttendeeIds: [],
      createPartnerIds: [],
    });
  });

  test('duplicate link commands keep duplicates like the source list', () => {
    expect(
      planAttendeeCommands(
        [
          [4, 5n],
          [4, 5n],
        ],
        existingPartnerIds,
        existingAttendees,
      ).createPartnerIds,
    ).toEqual([5n, 5n]);
  });

  test('without an event there is nothing to unlink', () => {
    expect(planAttendeeCommands([[3, 1n]], [], [])).toEqual({
      unlinkAttendeeIds: [],
      createPartnerIds: [],
    });
  });
});

describe('computeNewInvitedAttendees', () => {
  // _get_new_invited_attendees (:2074-2079).
  test('new attendees are invited on an ordinary write', () => {
    expect(computeNewInvitedAttendees([3n, 2n, 1n], [2n], { name: 'x' })).toEqual([3n, 1n]);
  });

  test('leaving the draft invites every current attendee', () => {
    expect(computeNewInvitedAttendees([3n, 2n, 1n], [2n], { is_draft: false })).toEqual([
      3n,
      2n,
      1n,
    ]);
  });

  test('an is_draft value that stays truthy keeps the difference', () => {
    expect(computeNewInvitedAttendees([3n, 2n], [2n], { is_draft: true })).toEqual([3n]);
  });
});

describe('computeSkipSendMailStatusUpdate', () => {
  // _skip_send_mail_status_update (:1595-1597): a draft event.
  test('only a draft event skips sending', () => {
    expect(computeSkipSendMailStatusUpdate(true)).toBe(true);
    expect(computeSkipSendMailStatusUpdate(false)).toBe(false);
  });
});

describe('computeTrackLogDefaultSubtype', () => {
  // _track_log_get_default_subtype (:1599-1602).
  test('time and location changes use the event-updated subtype', () => {
    expect(computeTrackLogDefaultSubtype(['start'])).toBe('calendar.mt_calendar_event_updated');
    expect(computeTrackLogDefaultSubtype(['stop'])).toBe('calendar.mt_calendar_event_updated');
    expect(computeTrackLogDefaultSubtype(['location'])).toBe('calendar.mt_calendar_event_updated');
    expect(computeTrackLogDefaultSubtype(['name', 'location'])).toBe(
      'calendar.mt_calendar_event_updated',
    );
  });

  test('other changes fall back to the mail.thread default', () => {
    expect(computeTrackLogDefaultSubtype(['name'])).toBeNull();
    expect(computeTrackLogDefaultSubtype([])).toBeNull();
  });
});
