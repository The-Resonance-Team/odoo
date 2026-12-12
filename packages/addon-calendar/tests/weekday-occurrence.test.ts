import { describe, expect, test } from 'bun:test';

import { getWeekdayOccurrence } from '@odoo/addon-calendar';

// Odoo 20 source: odoo-old/addons/calendar/models/calendar_event.py (pinned
// 67611077d3ee), get_weekday_occurence :80-93. The docstring examples are the
// only Odoo cases; calendar ships no test for this helper.

describe('getWeekdayOccurrence (get_weekday_occurence, :80-93)', () => {
  test('the docstring examples', () => {
    expect(getWeekdayOccurrence('2019-12-17')).toBe(3); // third Tuesday
    expect(getWeekdayOccurrence('2019-12-25')).toBe(-1); // last Friday
  });

  test('the first three occurrences keep their number', () => {
    expect(getWeekdayOccurrence('2019-12-01')).toBe(1);
    expect(getWeekdayOccurrence('2019-12-08')).toBe(2);
    expect(getWeekdayOccurrence('2019-12-15')).toBe(3);
  });

  test('the fourth and fifth occurrences are the last one', () => {
    expect(getWeekdayOccurrence('2019-12-22')).toBe(-1);
    expect(getWeekdayOccurrence('2019-12-29')).toBe(-1);
  });
});
