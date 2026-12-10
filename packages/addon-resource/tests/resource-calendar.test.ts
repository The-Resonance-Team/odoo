import { describe, expect, test } from 'bun:test';

import { computeWorkResourcesCount } from '../index';

// Odoo 20 source: odoo-old/addons/resource/models/resource_calendar.py
// (pinned 67611077d3ee): _compute_work_resources_count :249-257. The other
// calendar computes live in calendar-hours.test.ts (base slice) and
// resource-calendar-rates.test.ts (:269-280).

describe('computeWorkResourcesCount (:249-257)', () => {
  test('resources are counted per calendar, missing ones are 0', () => {
    // :251-255: _read_group over resource.resource grouped by calendar_id, then
    // resources_per_calendar.get(calendar, 0).
    const counts = computeWorkResourcesCount(
      [1n, 2n],
      [{ calendarId: 1n }, { calendarId: 1n }, { calendarId: null }, { calendarId: 3n }],
    );
    expect(counts.get(1n)).toBe(2);
    expect(counts.get(2n)).toBe(0);
    expect(counts.has(3n)).toBe(false);
  });
});
