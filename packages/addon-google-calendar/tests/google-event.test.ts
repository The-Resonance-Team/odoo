import { describe, expect, test } from 'bun:test';

import type { GoogleEventData } from '../index';
import {
  filterCancelledEvents,
  fullRecurringEventId,
  getEventRrule,
  getMeetingUrl,
  getMetaOdooId,
  isAvailable,
  isCancelled,
  isRecurrence,
  isRecurrenceFollower,
  isRecurrent,
  isTypeAmbiguous,
  resolveOwnerId,
  resolveTypeAmbiguity,
} from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/utils/google_event.py
//   rrule :25-32, _meta_odoo_id :34-41, owner :57-88, clear_type_ambiguity
//   :90-96, is_recurrence :98-107, is_recurrent :109-111, is_cancelled
//   :112-113, is_recurrence_follower :115-116, full_recurring_event_id
//   :118-151, _is_type_ambiguous :164-168, get_meeting_url :177-181,
//   is_available :183-184.

function event(overrides: Record<string, unknown> = {}): GoogleEventData {
  return { id: 'event-id', ...overrides };
}

describe('getEventRrule', () => {
  // rrule :25-32.
  test('the first recurrence item holding RRULE wins', () => {
    expect(
      getEventRrule(
        event({ recurrence: ['EXDATE;TZID=UTC:20200101T000000', 'RRULE:FREQ=DAILY;COUNT=2'] }),
      ),
    ).toBe('RRULE:FREQ=DAILY;COUNT=2');
  });
  test('no recurrence list or no RRULE is null', () => {
    expect(getEventRrule(event())).toBeNull();
    expect(getEventRrule(event({ recurrence: ['EXDATE;TZID=UTC:20200101T000000'] }))).toBeNull();
    // clear_type_ambiguity stores a plain boolean on ambiguous events.
    expect(getEventRrule(event({ recurrence: true }))).toBeNull();
  });
});

describe('type ambiguity', () => {
  // _is_type_ambiguous :164-168 and clear_type_ambiguity :90-96.
  test('only a cancelled event without a recurrence key is ambiguous', () => {
    expect(isTypeAmbiguous(event({ status: 'cancelled' }))).toBe(true);
    expect(isTypeAmbiguous(event({ status: 'cancelled', recurrence: [] }))).toBe(false);
    expect(isTypeAmbiguous(event({ status: 'confirmed' }))).toBe(false);
  });
  test('ambiguity resolves from the linked Odoo model', () => {
    const resolved = resolveTypeAmbiguity(
      [
        { id: 'a', odooId: 1 },
        { id: 'b', odooId: 2 },
        { id: 'c', odooId: null },
      ],
      new Set([2]),
    );
    expect([...resolved.entries()]).toEqual([
      ['a', false],
      ['b', true],
      ['c', false],
    ]);
  });
});

describe('recurrence flags', () => {
  // is_recurrence :98-107, is_recurrent :109-111, is_cancelled :112-113.
  test('a recurrence list needs an actual RRULE', () => {
    expect(isRecurrence(event({ recurrence: ['RRULE:FREQ=WEEKLY'] }))).toBe(true);
    expect(isRecurrence(event({ recurrence: ['EXDATE;TZID=UTC:20200101T000000'] }))).toBe(false);
    expect(isRecurrence(event({ recurrence: true }))).toBe(true);
  });
  test('an instance or a series is recurrent', () => {
    expect(isRecurrent(event({ recurringEventId: 'series' }))).toBe(true);
    expect(isRecurrent(event({ recurrence: ['RRULE:FREQ=DAILY'] }))).toBe(true);
    expect(isRecurrent(event())).toBe(false);
  });
  test('a cancelled status is detected', () => {
    expect(isCancelled(event({ status: 'cancelled' }))).toBe(true);
    expect(isCancelled(event({ status: 'confirmed' }))).toBe(false);
  });
});

describe('isRecurrenceFollower', () => {
  // is_recurrence_follower :115-116: Python dict equality ignores key order.
  test('no original start time follows the recurrence', () => {
    expect(isRecurrenceFollower(event())).toBe(true);
  });
  test('the original start time compared to the start, order-insensitively', () => {
    expect(
      isRecurrenceFollower(
        event({
          originalStartTime: { dateTime: '2020-01-13T16:55:00+01:00', timeZone: 'Europe/Brussels' },
          start: { timeZone: 'Europe/Brussels', dateTime: '2020-01-13T16:55:00+01:00' },
        }),
      ),
    ).toBe(true);
    expect(
      isRecurrenceFollower(
        event({
          originalStartTime: { dateTime: '2020-01-13T16:55:00+01:00' },
          start: { dateTime: '2020-01-13T17:55:00+01:00' },
        }),
      ),
    ).toBe(false);
  });
});

describe('fullRecurringEventId', () => {
  // full_recurring_event_id :118-151.
  test('a moved instance rebuilds ID_RANGE_TIMESTAMP', () => {
    // test_recurrence_edit_specific_event (test_sync_google2odoo.py:2113): the
    // instance id is ID_TIMESTAMP and the range lives in recurringEventId.
    const base = 'oj44nep1ldf8a3ll02uip0c9aa';
    const recurringEventId = `${base}_R20200106T080000`;
    expect(fullRecurringEventId(event({ id: `${base}_20200113T080000Z`, recurringEventId }))).toBe(
      `${recurringEventId}_20200113T080000Z`,
    );
    // The backward compatibility payload with the range removed has no match.
    expect(
      fullRecurringEventId(event({ id: `${base}_20200113T080000Z`, recurringEventId: base })),
    ).toBeNull();
  });
  test('mismatched prefixes or a non recurrent event is null', () => {
    expect(
      fullRecurringEventId(
        event({
          id: 'other_R20200106T080000_20200113T080000Z',
          recurringEventId: 'id_R20200106T080000',
        }),
      ),
    ).toBeNull();
    expect(fullRecurringEventId(event({ id: 'id_20200113T080000Z' }))).toBeNull();
  });
});

describe('meeting url and availability', () => {
  // get_meeting_url :177-181, is_available :183-184.
  test('the video entry point uri is the meeting url', () => {
    expect(
      getMeetingUrl(
        event({
          conferenceData: {
            entryPoints: [
              { entryPointType: 'phone', uri: 'tel:123' },
              { entryPointType: 'video', uri: 'https://meet.google.com/abc' },
            ],
          },
        }),
      ),
    ).toBe('https://meet.google.com/abc');
    expect(getMeetingUrl(event({ conferenceData: { entryPoints: [] } }))).toBeNull();
    expect(getMeetingUrl(event())).toBeNull();
  });
  test('a transparent event is available', () => {
    expect(isAvailable(event({ transparency: 'transparent' }))).toBe(true);
    expect(isAvailable(event({ transparency: 'opaque' }))).toBe(false);
    expect(isAvailable(event())).toBe(false);
  });
});

describe('getMetaOdooId', () => {
  // _meta_odoo_id :34-41.
  test('the shared property wins, the private one is the fallback', () => {
    expect(
      getMetaOdooId(
        event({
          extendedProperties: { shared: { db_odoo_id: '42' }, private: { db_odoo_id: '7' } },
        }),
        'db',
      ),
    ).toBe(42);
    expect(
      getMetaOdooId(event({ extendedProperties: { private: { db_odoo_id: '7' } } }), 'db'),
    ).toBe(7);
  });
  test('missing or unparsable values are null', () => {
    expect(getMetaOdooId(event(), 'db')).toBeNull();
    expect(
      getMetaOdooId(event({ extendedProperties: { shared: { db_odoo_id: 'invalid' } } }), 'db'),
    ).toBeNull();
  });
});

describe('resolveOwnerId', () => {
  // owner :57-88, replayed from test_invalid_owner_property and
  // test_valid_owner_property (test_sync_google2odoo.py:200-255).
  const base = {
    metadataOwnerId: null as number | null,
    metadataOwnerExists: false,
    creatorIsSelf: false,
    creatorEmailNormalized: null as string | null,
    userIdByEmail: null as number | null,
    currentUserId: 1,
  };
  test('an existing metadata owner wins', () => {
    expect(
      resolveOwnerId({
        ...base,
        metadataOwnerId: 5,
        metadataOwnerExists: true,
        creatorIsSelf: true,
      }),
    ).toBe(5);
  });
  test('a missing metadata owner falls back to the self creator', () => {
    expect(
      resolveOwnerId({
        ...base,
        metadataOwnerId: 99,
        metadataOwnerExists: false,
        creatorIsSelf: true,
      }),
    ).toBe(1);
  });
  test('the creator email resolves to a user, else nothing', () => {
    expect(
      resolveOwnerId({ ...base, creatorEmailNormalized: 'a@example.com', userIdByEmail: 7 }),
    ).toBe(7);
    expect(resolveOwnerId({ ...base, creatorEmailNormalized: 'a@example.com' })).toBeNull();
    expect(resolveOwnerId(base)).toBeNull();
  });
});

describe('filterCancelledEvents', () => {
  // cancelled :153-154.
  test('keeps the cancelled events in order', () => {
    const events = [
      event({ id: 'a' }),
      event({ id: 'b', status: 'cancelled' }),
      event({ id: 'c', status: 'cancelled' }),
    ];
    expect(filterCancelledEvents(events).map((item) => item.id)).toEqual(['b', 'c']);
  });
});
