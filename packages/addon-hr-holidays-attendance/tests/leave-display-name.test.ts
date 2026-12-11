import { describe, expect, test } from 'bun:test';

import { computeTimeRuleLeaveDisplayName } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_leave.py:9-20.
// This addon's Odoo tests do not assert the display name directly; the cases
// come from the source's f-string arithmetic.

const base = {
  timeRuleId: 1n,
  dateFrom: new Date('2024-01-01T08:00:00Z'),
  dateTo: new Date('2024-01-01T09:30:00Z'),
  workEntryTypeName: 'Overtime',
  baseDisplayName: 'base',
};

describe('computeTimeRuleLeaveDisplayName (_compute_display_name, :9-20)', () => {
  test('names the leave after its type and duration', () => {
    expect(computeTimeRuleLeaveDisplayName(base)).toBe('Overtime 1h30');
  });

  test('a whole number of hours drops the minutes part', () => {
    expect(
      computeTimeRuleLeaveDisplayName({ ...base, dateTo: new Date('2024-01-01T10:00:00Z') }),
    ).toBe('Overtime 2h');
  });

  test('less than an hour keeps the 0h prefix and two-minute digits', () => {
    expect(
      computeTimeRuleLeaveDisplayName({ ...base, dateTo: new Date('2024-01-01T08:45:00Z') }),
    ).toBe('Overtime 0h45');
  });

  test('seconds are truncated, not rounded', () => {
    expect(
      computeTimeRuleLeaveDisplayName({ ...base, dateTo: new Date('2024-01-01T09:30:59Z') }),
    ).toBe('Overtime 1h30');
  });

  test('leaves without a time rule or dates keep the base name', () => {
    expect(computeTimeRuleLeaveDisplayName({ ...base, timeRuleId: null })).toBe('base');
    expect(computeTimeRuleLeaveDisplayName({ ...base, dateFrom: null })).toBe('base');
    expect(computeTimeRuleLeaveDisplayName({ ...base, dateTo: null })).toBe('base');
  });

  test("an unset type name renders Python's False", () => {
    expect(computeTimeRuleLeaveDisplayName({ ...base, workEntryTypeName: null })).toBe(
      'False 1h30',
    );
  });
});
