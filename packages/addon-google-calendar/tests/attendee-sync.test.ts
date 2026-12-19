import { describe, expect, test } from 'bun:test';

import { planAttendeeEventSync } from '../index';

// Odoo 20 source: odoo-old/addons/google_calendar/models/calendar_attendee.py
//   _sync_event :30-37 (pinned 67611077d3ee).

describe('planAttendeeEventSync', () => {
  test('linked events are grouped by foreign organizer, the rest stay with the user', () => {
    const plan = planAttendeeEventSync(
      [
        { id: 1, googleId: 'g1', userId: 5 },
        { id: 2, googleId: 'g2', userId: 1 },
        { id: 3, googleId: 'g3', userId: null },
        { id: 4, googleId: null, userId: 5 },
        { id: 5, googleId: 'g5', userId: 5 },
      ],
      1,
    );
    expect([...plan.byOwner.entries()]).toEqual([[5, [1, 5]]]);
    expect(plan.currentUserEventIds).toEqual([2, 3]);
  });
  test('no linked event plans nothing', () => {
    expect(planAttendeeEventSync([], 1)).toEqual({
      byOwner: new Map(),
      currentUserEventIds: [],
    });
  });
});
