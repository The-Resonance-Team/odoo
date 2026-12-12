import { describe, expect, test } from 'bun:test';
import {
  computeActivityCalendarEventId,
  computeActivityCreateContext,
  computeActivityDoneMessageExtraValues,
  computeActivitySyncValues,
  planActivityDeadlineSync,
} from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/mail_activity.py,
// mail_activity_mixin.py and calendar_event.py (pinned 67611077d3ee). Odoo
// cases: odoo-old/addons/calendar/tests/test_calendar_activity.py
// (test_event_activity, test_synchronize_activity_timezone,
// test_synchronize_activity_timezone_allday) and
// test_mail_activity_mixin.py (test_activity_calendar_event_id).

describe('planActivityDeadlineSync', () => {
  // mail_activity.write (:14-33).
  const timed = {
    dateDeadlineInVals: true,
    hasCalendarEvent: true,
    dateDeadline: '2025-06-30',
    tz: 'Australia/Brisbane',
    start: new Date('2025-06-27T21:00:00Z'),
    allday: false as const,
  };

  test('nothing happens without a changed deadline, an event or after the guard', () => {
    expect(planActivityDeadlineSync({ ...timed, dateDeadlineInVals: false })).toBeNull();
    expect(planActivityDeadlineSync({ ...timed, hasCalendarEvent: false })).toBeNull();
    expect(planActivityDeadlineSync({ ...timed, meetingUpdateGuard: true })).toBeNull();
  });

  test('a timed event shifts the start by the day difference in the user timezone', () => {
    // test_synchronize_activity_timezone: deadline 2025-06-30 moves a
    // 2025-06-27 21:00 UTC start to 2025-06-29 21:00 UTC, since the start is
    // the 28th in Brisbane.
    expect(planActivityDeadlineSync(timed)).toEqual(new Date('2025-06-29T21:00:00Z'));
  });

  test('without a timezone the naive UTC date is compared', () => {
    expect(planActivityDeadlineSync({ ...timed, tz: null, dateDeadline: '2025-06-28' })).toEqual(
      new Date('2025-06-28T21:00:00Z'),
    );
  });

  test('a same-day deadline keeps the start', () => {
    expect(planActivityDeadlineSync({ ...timed, dateDeadline: '2025-06-28' })).toEqual(
      new Date('2025-06-27T21:00:00Z'),
    );
  });

  test('an all-day event applies the date difference directly', () => {
    // test_synchronize_activity_timezone_allday: start_date 2025-06-22,
    // start 08:00, deadline 2025-06-30 gives 2025-06-30 08:00.
    expect(
      planActivityDeadlineSync({
        ...timed,
        allday: true,
        start: new Date('2025-06-22T08:00:00Z'),
        startDate: '2025-06-22',
      }),
    ).toEqual(new Date('2025-06-30T08:00:00Z'));
  });

  test('an all-day event with the same date does not write', () => {
    expect(
      planActivityDeadlineSync({
        ...timed,
        allday: true,
        startDate: '2025-06-30',
      }),
    ).toBeNull();
  });
});

describe('computeActivitySyncValues', () => {
  // calendar.event._sync_activities (:1608-1629).
  const event = {
    isDraft: false,
    name: 'Meeting',
    description: 'Notes',
    start: new Date('2025-06-27T21:00:00Z'),
    allday: false,
    userId: 5n,
  };

  test('a name change updates the summary', () => {
    expect(computeActivitySyncValues(event, { changedFields: ['name'] })).toEqual({
      summary: 'Meeting',
    });
  });

  test('a draft prefixes the summary, or is alone without a name', () => {
    expect(
      computeActivitySyncValues({ ...event, isDraft: true }, { changedFields: ['name'] }),
    ).toEqual({ summary: '[Draft] Meeting' });
    expect(
      computeActivitySyncValues(
        { ...event, isDraft: true, name: null },
        { changedFields: ['is_draft'] },
      ),
    ).toEqual({ summary: '[Draft]' });
  });

  test('leaving the draft rewrites the plain summary', () => {
    expect(computeActivitySyncValues(event, { changedFields: ['is_draft'] })).toEqual({
      summary: 'Meeting',
    });
  });

  test('an empty name writes no summary', () => {
    expect(
      computeActivitySyncValues({ ...event, name: null }, { changedFields: ['name'] }),
    ).toBeNull();
  });

  test('a description change updates the note', () => {
    expect(computeActivitySyncValues(event, { changedFields: ['description'] })).toEqual({
      note: 'Notes',
    });
    expect(
      computeActivitySyncValues(
        { ...event, description: null },
        { changedFields: ['description'] },
      ),
    ).toEqual({ note: null });
  });

  test('a start change updates the deadline unless guarded', () => {
    expect(
      computeActivitySyncValues(event, {
        changedFields: ['start'],
        tz: 'Australia/Brisbane',
      }),
    ).toEqual({ date_deadline: '2025-06-28' });
    expect(
      computeActivitySyncValues(event, {
        changedFields: ['start'],
        tz: 'Australia/Brisbane',
        meetingUpdateGuard: true,
      }),
    ).toBeNull();
  });

  test('a user change updates the assignee', () => {
    expect(computeActivitySyncValues(event, { changedFields: ['user_id'] })).toEqual({
      user_id: 5n,
    });
    expect(
      computeActivitySyncValues({ ...event, userId: null }, { changedFields: ['user_id'] }),
    ).toEqual({ user_id: null });
  });

  test('several changed fields are combined', () => {
    expect(
      computeActivitySyncValues(event, {
        changedFields: ['name', 'description', 'user_id'],
      }),
    ).toEqual({ summary: 'Meeting', note: 'Notes', user_id: 5n });
  });

  test('an event without meeting activities writes nothing', () => {
    expect(computeActivitySyncValues(event, { changedFields: ['name'] }, false)).toBeNull();
  });
});

describe('computeActivityCreateContext', () => {
  // action_create_calendar_event context (:45-58).
  const values = {
    activityTypeId: 1n,
    defaultResId: 7n,
    defaultResModel: 'res.partner',
    resName: 'Meeting with partner',
    description: '<p>Agenda</p>',
    meetingActivityIds: [1n],
    partnerIds: [3n, 4n],
    userId: 2n,
    initialDate: '2025-06-19',
    calendarEventId: 8n,
    origActivityIds: [1n],
  };

  test('the context carries the activity defaults', () => {
    expect(computeActivityCreateContext(values)).toEqual({
      default_activity_type_id: 1n,
      default_res_id: 7n,
      default_res_model: 'res.partner',
      default_name: 'Meeting with partner',
      default_description: '<p>Agenda</p>',
      default_meeting_activity_ids: [[6, 0, [1n]]],
      default_partner_ids: [3n, 4n],
      default_user_id: 2n,
      initial_date: '2025-06-19',
      default_calendar_event_id: 8n,
      orig_activity_ids: [1n],
      return_to_parent_breadcrumb: true,
    });
  });

  test('absent ids and models are null (Odoo False)', () => {
    expect(
      computeActivityCreateContext({
        ...values,
        defaultResId: null,
        defaultResModel: null,
        userId: null,
        calendarEventId: null,
      }),
    ).toMatchObject({
      default_res_id: null,
      default_res_model: null,
      default_user_id: null,
      default_calendar_event_id: null,
    });
  });

  test('the id lists are copied', () => {
    const partnerIds = [3n];
    const context = computeActivityCreateContext({
      ...values,
      partnerIds,
      origActivityIds: partnerIds,
    });
    expect(context.default_partner_ids).toEqual([3n]);
    expect(context.default_partner_ids).not.toBe(partnerIds);
    expect(context.orig_activity_ids).not.toBe(partnerIds);
  });
});

describe('computeActivityDoneMessageExtraValues', () => {
  // _get_activity_done_message_extra_values (:77-94).
  test('no partner gives no extra values (Odoo empty dict)', () => {
    expect(computeActivityDoneMessageExtraValues([])).toBeNull();
  });

  test('one and two names', () => {
    expect(computeActivityDoneMessageExtraValues(['A'])).toEqual({
      attendee_names: 'A',
      truncated_attendee_names: 'A',
    });
    expect(computeActivityDoneMessageExtraValues(['A', 'B'])).toEqual({
      attendee_names: 'A and B',
      truncated_attendee_names: 'A and B',
    });
  });

  test('three names are not truncated', () => {
    expect(computeActivityDoneMessageExtraValues(['A', 'B', 'C'])).toEqual({
      attendee_names: 'A, B, and C',
      truncated_attendee_names: 'A, B, and C',
    });
  });

  test('more than three names keep two plus a count', () => {
    expect(computeActivityDoneMessageExtraValues(['A', 'B', 'C', 'D'])).toEqual({
      attendee_names: 'A, B, C, and D',
      truncated_attendee_names: 'A, B, and 2 others',
    });
    expect(computeActivityDoneMessageExtraValues(['A', 'B', 'C', 'D', 'E'])).toEqual({
      attendee_names: 'A, B, C, D, and E',
      truncated_attendee_names: 'A, B, and 3 others',
    });
  });
});

describe('computeActivityCalendarEventId', () => {
  // _compute_activity_calendar_event_id (mail_activity_mixin.py:13-21).
  test('only the next activity counts', () => {
    expect(computeActivityCalendarEventId([5n, 6n])).toBe(5n);
    expect(computeActivityCalendarEventId([null, 6n])).toBeNull();
    expect(computeActivityCalendarEventId([6n])).toBe(6n);
    expect(computeActivityCalendarEventId([])).toBeNull();
  });
});
