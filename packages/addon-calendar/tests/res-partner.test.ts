import { describe, expect, test } from 'bun:test';

import type { AttendeeRecord, BusyEvent, MeetingRow, PartnerNode } from '../index';
import {
  computeCreationMessage,
  computeMeeting,
  computeMeetingCount,
  computeMeetingDisplay,
  getAttendeeDetail,
  getBusyCalendarEvents,
} from '../index';

// Odoo 20 source: odoo-old/addons/calendar/models/res_partner.py
//   _compute_meeting_count :23-27, _compute_meeting_display :29-47,
//   _compute_meeting :49-80, get_attendee_detail :82-106,
//   _creation_message :108-113, _get_busy_calendar_events :136-155.
// Odoo cases: test_res_partner.py test_meeting_count :10 (partner hierarchy
// and ir.rules) and test_view_multicompany_contact_with_inaccessible_meeting_parent :81.

const PARTNERS: readonly PartnerNode[] = [
  { id: 1, parentId: null },
  { id: 2, parentId: 1 },
  { id: 3, parentId: 1 },
  { id: 4, parentId: 3 },
  { id: 5, parentId: null },
  { id: 6, parentId: null },
  { id: 7, parentId: 6 },
];

// Events visible after ir.rules: test_res_partner.py removes event_9 and
// event_10 created with sudo() for partners 2/3 and 5.
const MEETING_ROWS: readonly MeetingRow[] = [
  ...[1, 2, 3, 4].map((partnerId) => ({ partnerId, eventId: 1 })),
  ...[1, 3].map((partnerId) => ({ partnerId, eventId: 2 })),
  ...[2, 3].map((partnerId) => ({ partnerId, eventId: 3 })),
  ...[3, 4].map((partnerId) => ({ partnerId, eventId: 4 })),
  { partnerId: 1, eventId: 5 },
  { partnerId: 3, eventId: 6 },
  { partnerId: 4, eventId: 7 },
  { partnerId: 5, eventId: 8 },
  { partnerId: 5, eventId: 9 },
  { partnerId: 7, eventId: 9 },
];

describe('computeMeeting', () => {
  // _compute_meeting :49-80.
  const meetings = computeMeeting({
    partnerIds: [1, 2, 3, 4, 5, 6, 7],
    partners: PARTNERS,
    meetingRows: MEETING_ROWS,
  });

  // test_meeting_count :10 asserts these counts.
  test('a parent carries its descendants meetings', () => {
    expect(computeMeetingCount(meetings, 1)).toBe(7);
    expect(computeMeetingCount(meetings, 2)).toBe(2);
    expect(computeMeetingCount(meetings, 3)).toBe(6);
    expect(computeMeetingCount(meetings, 4)).toBe(3);
    expect(computeMeetingCount(meetings, 5)).toBe(2);
    expect(computeMeetingCount(meetings, 6)).toBe(1);
    expect(computeMeetingCount(meetings, 7)).toBe(1);
  });

  test('the collected event ids are the union of the subtree', () => {
    expect(meetings.get(1)).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect(meetings.get(3)).toEqual([1, 2, 3, 4, 6, 7]);
  });

  test('a partner with no meeting has an empty list', () => {
    const none = computeMeeting({ partnerIds: [8], partners: [], meetingRows: [] });
    expect(none.get(8)).toEqual([]);
  });
});

describe('computeMeetingDisplay', () => {
  // _compute_meeting_display :29-47.
  test('the next meeting date is shown in the partner timezone', () => {
    const display = computeMeetingDisplay({
      partnerIds: [1],
      meetingCounts: new Map([[1, 2]]),
      nextMeetingStart: new Map([[1, new Date('2023-11-15T23:30:00Z')]]),
      partnerTimeZones: new Map([[1, 'America/Lima']]),
    });
    expect(display.get(1)).toEqual({ label: 'Next Meeting', nextDate: '2023-11-15' });
  });
  test('the same instant is the next day in Manila', () => {
    const display = computeMeetingDisplay({
      partnerIds: [1],
      meetingCounts: new Map([[1, 2]]),
      nextMeetingStart: new Map([[1, new Date('2023-11-15T23:30:00Z')]]),
      partnerTimeZones: new Map([[1, 'Asia/Manila']]),
    });
    expect(display.get(1)).toEqual({ label: 'Next Meeting', nextDate: '2023-11-16' });
  });
  test('past meetings only show Meetings', () => {
    const display = computeMeetingDisplay({
      partnerIds: [2],
      meetingCounts: new Map([[2, 3]]),
      nextMeetingStart: new Map(),
    });
    expect(display.get(2)).toEqual({ label: 'Meetings', nextDate: null });
  });
  test('no meeting shows No Meetings', () => {
    const display = computeMeetingDisplay({
      partnerIds: [3],
      meetingCounts: new Map([[3, 0]]),
      nextMeetingStart: new Map(),
    });
    expect(display.get(3)).toEqual({ label: 'No Meetings', nextDate: null });
  });
});

describe('getAttendeeDetail', () => {
  // get_attendee_detail :82-106.
  const attendees: readonly AttendeeRecord[] = [
    {
      id: 1001,
      partnerId: 10,
      state: 'accepted',
      eventId: 100,
      eventUserId: 1,
      eventUserPartnerId: 50,
      eventIsOrganizerAlone: true,
      partnerDisplayName: 'Alice',
      partnerShare: false,
    },
    {
      id: 1002,
      partnerId: 11,
      state: 'needsAction',
      eventId: 100,
      eventUserId: 1,
      eventUserPartnerId: 50,
      eventIsOrganizerAlone: true,
      partnerDisplayName: 'Bob',
      partnerShare: true,
    },
    {
      id: 1003,
      partnerId: 12,
      state: 'declined',
      eventId: 100,
      eventUserId: 1,
      eventUserPartnerId: 50,
      eventIsOrganizerAlone: true,
      partnerDisplayName: 'Carol',
      partnerShare: false,
    },
    {
      id: 1004,
      partnerId: 50,
      state: 'accepted',
      eventId: 100,
      eventUserId: 1,
      eventUserPartnerId: 50,
      eventIsOrganizerAlone: true,
      partnerDisplayName: 'Zoe',
      partnerShare: false,
    },
  ];

  test('attendees of the given partners are described in order', () => {
    expect(
      getAttendeeDetail({
        partnerIds: [10, 11, 50],
        currentUserId: 1,
        currentUserPartnerId: 10,
        attendees,
      }),
    ).toEqual([
      {
        id: 10,
        name: 'Alice',
        status: 'accepted',
        eventId: 100,
        attendeeId: 1001,
        isAlone: true,
        isOrganizer: 0,
        isInternal: true,
      },
      {
        id: 11,
        name: 'Bob',
        status: 'needsAction',
        eventId: 100,
        attendeeId: 1002,
        isAlone: false,
        isOrganizer: 0,
        isInternal: false,
      },
      {
        id: 50,
        name: 'Zoe',
        status: 'accepted',
        eventId: 100,
        attendeeId: 1004,
        isAlone: false,
        isOrganizer: 1,
        isInternal: true,
      },
    ]);
  });
});

describe('getBusyCalendarEvents', () => {
  // _get_busy_calendar_events :136-155.
  const events: readonly BusyEvent[] = [
    {
      id: 1,
      partnerIds: [10, 11],
      start: new Date('2023-11-15T09:00:00Z'),
      stop: new Date('2023-11-15T10:00:00Z'),
      showAs: 'busy',
    },
    {
      id: 2,
      partnerIds: [11],
      start: new Date('2023-11-15T10:00:00Z'),
      stop: new Date('2023-11-15T11:00:00Z'),
      showAs: 'busy',
    },
    {
      id: 3,
      partnerIds: [10],
      start: new Date('2023-11-15T09:30:00Z'),
      stop: new Date('2023-11-15T10:30:00Z'),
      showAs: 'free',
    },
    {
      id: 4,
      partnerIds: [10],
      start: new Date('2023-11-15T08:00:00Z'),
      stop: new Date('2023-11-15T08:30:00Z'),
      showAs: 'busy',
    },
    {
      id: 5,
      partnerIds: [10],
      start: new Date('2023-11-15T11:00:00Z'),
      stop: new Date('2023-11-15T12:00:00Z'),
      showAs: 'busy',
    },
    {
      id: 6,
      partnerIds: [12],
      start: new Date('2023-11-15T09:30:00Z'),
      stop: new Date('2023-11-15T10:30:00Z'),
      showAs: 'busy',
    },
  ];

  test('busy events intersecting the interval are grouped by partner', () => {
    expect(
      getBusyCalendarEvents({
        events,
        partnerIds: [10, 11],
        startDatetime: new Date('2023-11-15T09:00:00Z'),
        endDatetime: new Date('2023-11-15T11:00:00Z'),
      }),
    ).toEqual(
      new Map([
        [10, [1, 5]],
        [11, [1, 2]],
      ]),
    );
  });

  test('the interval bounds are inclusive', () => {
    expect(
      getBusyCalendarEvents({
        events,
        partnerIds: [10],
        startDatetime: new Date('2023-11-15T10:00:00Z'),
        endDatetime: new Date('2023-11-15T11:00:00Z'),
      }).get(10),
    ).toEqual([1, 5]);
  });
});

describe('computeCreationMessage', () => {
  // _creation_message :108-113.
  test('the calendar sync context wins', () => {
    expect(computeCreationMessage(true, 'Contact created.')).toBe(
      'Contact created through Calendar sync.',
    );
  });
  test('otherwise the base message is kept', () => {
    expect(computeCreationMessage(false, 'Contact created.')).toBe('Contact created.');
  });
});
