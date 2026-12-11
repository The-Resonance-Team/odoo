import { describe, expect, test } from 'bun:test';

import { affectsTimeRules, getTimeRuleAffected } from '../index';
import type { CalendarLeave, CalendarLeaveEmployee } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/resource_calendar_leaves.py:10-80.
// Odoo cases: tests/test_time_rule_pipeline.py test_public_holiday_unlink_restores_overtime,
// test_public_holiday_write_date_shifts_overtime and
// test_public_holiday_create_does_not_clear_overtime exercise the retrigger this plan feeds.

const df = new Date('2022-12-12T00:00:00Z');
const dt = new Date('2022-12-12T23:59:59Z');

const employees: CalendarLeaveEmployee[] = [
  { id: 1n, resourceCalendarId: 10n, companyId: 1n },
  { id: 2n, resourceCalendarId: 20n, companyId: 1n },
  { id: 3n, resourceCalendarId: 10n, companyId: 2n },
  { id: 4n, resourceCalendarId: null, companyId: 2n },
];

function leave(overrides: Partial<CalendarLeave> = {}): CalendarLeave {
  return {
    id: 1n,
    resourceId: null,
    dateFrom: df,
    dateTo: dt,
    calendarId: null,
    companyId: null,
    ...overrides,
  };
}

describe('getTimeRuleAffected (_get_time_rule_affected, :10-50)', () => {
  test('a calendar holiday affects the employees of that schedule', () => {
    expect(getTimeRuleAffected([leave({ calendarId: 10n, companyId: 1n })], employees)).toEqual([
      { employeeId: 1n, dateFrom: df, dateTo: dt },
      { employeeId: 3n, dateFrom: df, dateTo: dt },
    ]);
  });

  test('a company holiday affects the employees of that company', () => {
    expect(getTimeRuleAffected([leave({ companyId: 2n })], employees)).toEqual([
      { employeeId: 3n, dateFrom: df, dateTo: dt },
      { employeeId: 4n, dateFrom: df, dateTo: dt },
    ]);
  });

  test('a holiday without company or calendar affects everyone', () => {
    expect(getTimeRuleAffected([leave()], employees)).toHaveLength(4);
  });

  test('the employee universe is the union of both domains, then filtered per holiday', () => {
    const result = getTimeRuleAffected(
      [leave({ companyId: 1n }), leave({ id: 2n, calendarId: 20n })],
      employees,
    );
    // Universe: company 1 (1, 2) OR calendar 20 (2) = 1, 2.
    expect(result).toEqual([
      { employeeId: 1n, dateFrom: df, dateTo: dt },
      { employeeId: 2n, dateFrom: df, dateTo: dt },
      { employeeId: 2n, dateFrom: df, dateTo: dt },
    ]);
  });

  test('leaves with a resource or missing dates are not public holidays', () => {
    expect(getTimeRuleAffected([leave({ resourceId: 5n })], employees)).toEqual([]);
    expect(getTimeRuleAffected([leave({ dateTo: null })], employees)).toEqual([]);
    expect(getTimeRuleAffected([leave({ dateFrom: null })], employees)).toEqual([]);
  });

  test('no matching employee gives no tuples', () => {
    expect(getTimeRuleAffected([leave({ calendarId: 99n })], employees)).toEqual([]);
    expect(getTimeRuleAffected([leave()], [])).toEqual([]);
  });
});

describe('affectsTimeRules (resource.calendar.leaves.write, :65-67)', () => {
  test('the four tracked fields retrigger, other fields do not', () => {
    for (const field of ['date_from', 'date_to', 'resource_id', 'calendar_id']) {
      expect(affectsTimeRules({ [field]: 1 })).toBe(true);
    }
    expect(affectsTimeRules({ name: 'Updated Holiday' })).toBe(false);
    expect(affectsTimeRules({})).toBe(false);
  });
});
