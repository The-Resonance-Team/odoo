import { describe, expect, test } from 'bun:test';

import { checkSlotHours, checkSlotTimeRange, checkSlotUnlink } from '@odoo/addon-event';

// Odoo 20 source: odoo-old/addons/event/models/event_slot.py (pinned
// 67611077d3ee)
//   _check_hours                   :47-54
//   _check_time_range              :55-70
//   _unlink_except_if_registrations :141-146
// No Odoo test asserts these messages; the cases are derived from the source.

const dt = (iso: string): Date => new Date(iso);

describe('checkSlotHours (:47-54)', () => {
  test('an hour must be between 0:00 and 23:59', () => {
    expect(checkSlotHours({ startHour: -1, endHour: 12, displayName: 'Slot' })).toBe(
      'A slot hour must be between 0:00 and 23:59.',
    );
    expect(checkSlotHours({ startHour: 9, endHour: 24, displayName: 'Slot' })).toBe(
      'A slot hour must be between 0:00 and 23:59.',
    );
  });

  test('the end hour must be later than the start hour', () => {
    expect(checkSlotHours({ startHour: 12, endHour: 12, displayName: 'Slot' })).toBe(
      'A slot end hour must be later than its start hour.\nSlot',
    );
    expect(checkSlotHours({ startHour: 13, endHour: 12, displayName: 'Slot' })).toBe(
      'A slot end hour must be later than its start hour.\nSlot',
    );
  });

  test('valid hours pass', () => {
    expect(checkSlotHours({ startHour: 9, endHour: 12, displayName: 'Slot' })).toBeNull();
  });
});

describe('checkSlotTimeRange (:55-70)', () => {
  const eventStart = dt('2025-04-21T06:30:00Z');
  const eventEnd = dt('2025-08-21T17:45:00Z');
  const formatDate = (value: Date): string => value.toISOString().slice(0, 10);
  const formatTime = (value: Date): string => value.toISOString().slice(11, 16);

  test('both bounds inside the event', () => {
    expect(
      checkSlotTimeRange({
        eventStart,
        eventEnd,
        slotStart: dt('2025-04-21T07:00:00Z'),
        slotEnd: dt('2025-04-21T10:00:00Z'),
        slotName: 'Apr 21, 2025',
        formatDate,
        formatTime,
      }),
    ).toBeNull();
  });

  test('a slot outside the event names both ranges', () => {
    expect(
      checkSlotTimeRange({
        eventStart,
        eventEnd,
        slotStart: dt('2025-04-21T05:00:00Z'),
        slotEnd: dt('2025-04-21T10:00:00Z'),
        slotName: 'Apr 21, 2025',
        formatDate,
        formatTime,
      }),
    ).toBe(
      'A slot cannot be scheduled outside of its event time range.\n\n' +
        'Event:\t2025-04-21, 06:30 - 2025-08-21, 17:45\n' +
        'Slot:\tApr 21, 2025',
    );
    expect(
      checkSlotTimeRange({
        eventStart,
        eventEnd,
        slotStart: dt('2025-04-21T07:00:00Z'),
        slotEnd: dt('2025-08-22T10:00:00Z'),
        slotName: 'Apr 21, 2025',
        formatDate,
        formatTime,
      }),
    ).not.toBeNull();
  });
});

describe('checkSlotUnlink (:141-146)', () => {
  test('slots with registrations cannot be deleted', () => {
    expect(
      checkSlotUnlink({ registrationCount: 1, displayNames: ['Apr 21, 2025', 'Apr 22, 2025'] }),
    ).toBe(
      'The following slots cannot be deleted while they have one or more registrations linked to them:\n- Apr 21, 2025\n- Apr 22, 2025',
    );
    expect(checkSlotUnlink({ registrationCount: 0, displayNames: [] })).toBeNull();
  });
});
