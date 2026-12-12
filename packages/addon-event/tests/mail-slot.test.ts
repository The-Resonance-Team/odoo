import { describe, expect, test } from 'bun:test';

import type { IntervalUnit } from '../index';
import type { IntervalType } from '../mail';
import { computeMailSlotScheduledDate } from '../mail';

// Odoo 20 source: odoo-old/addons/event/models/event_mail_slot.py (pinned
// 67611077d3ee)
//   _compute_scheduled_date :19-31
// Odoo case: odoo-old/addons/event/tests/test_event_mail_schedule.py
//   test_event_mail_schedule_on_slot :614-724

const dt = (iso: string): Date => new Date(iso);

describe('computeMailSlotScheduledDate (:20-27)', () => {
  // The slot datetimes of the Odoo case: 2021-03-23 07:00-17:00 UTC and
  // 2021-03-24 07:00-17:00 UTC.
  const start = dt('2021-03-23T07:00:00Z');
  const end = dt('2021-03-23T17:00:00Z');
  const cases: [IntervalType, IntervalUnit, number, Date][] = [
    ['before_event', 'days', 1, dt('2021-03-22T07:00:00Z')],
    ['before_event', 'now', 3, start],
    ['before_event', 'hours', 3, dt('2021-03-23T04:00:00Z')],
    ['after_event_start', 'hours', 3, dt('2021-03-23T10:00:00Z')],
    ['after_event', 'days', 1, dt('2021-03-24T17:00:00Z')],
    ['before_event_end', 'hours', 3, dt('2021-03-23T14:00:00Z')],
  ];
  for (const [intervalType, intervalUnit, intervalNbr, expected] of cases) {
    test(`${intervalType} ${intervalUnit} ${intervalNbr}`, () => {
      expect(
        computeMailSlotScheduledDate({
          intervalType,
          intervalUnit,
          intervalNbr,
          startDatetime: start,
          endDatetime: end,
        }),
      ).toEqual(expected);
    });
  }

  test('the microseconds are dropped', () => {
    expect(
      computeMailSlotScheduledDate({
        intervalType: 'before_event',
        intervalUnit: 'now',
        intervalNbr: 1,
        startDatetime: dt('2021-03-23T07:00:00.654321Z'),
        endDatetime: null,
      }),
    ).toEqual(start);
  });

  test('a missing slot date gives Odoo False', () => {
    expect(
      computeMailSlotScheduledDate({
        intervalType: 'before_event',
        intervalUnit: 'days',
        intervalNbr: 1,
        startDatetime: null,
        endDatetime: end,
      }),
    ).toBeNull();
  });
});
