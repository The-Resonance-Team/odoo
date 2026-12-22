import { describe, expect, test } from 'bun:test';

import { SandwichScenario } from './fixtures';

// Odoo 20 source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py
// Odoo cases: addons/l10n_in_hr_holidays/tests/test_sandwich_leave.py
// The scenario calendar is Mon-Fri and the company is Indian; expected values
// are the Odoo assertions, number_of_days and l10n_in_contains_sandwich_leaves.

describe('sandwich leave scenarios (test_sandwich_leave.py)', () => {
  test('test_sandwich_leave_friday_monday: Friday to Monday counts the weekend', () => {
    const scenario = new SandwichScenario();
    const leave = scenario.create({
      requestDateFrom: '2025-01-17',
      requestDateTo: '2025-01-20',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(4);
    expect(scenario.flag(leave.id)).toBe(true);
  });

  test('test_sandwich_leave_saturday_monday: a non-working start is not charged', () => {
    const scenario = new SandwichScenario();
    const leave = scenario.create({
      requestDateFrom: '2025-01-18',
      requestDateTo: '2025-01-20',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(1);
    expect(scenario.flag(leave.id)).toBe(false);
  });

  test('test_sandwich_leave_friday_sunday: a non-working end is not charged', () => {
    const scenario = new SandwichScenario();
    const leave = scenario.create({
      requestDateFrom: '2025-01-17',
      requestDateTo: '2025-01-19',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(1);
    expect(scenario.flag(leave.id)).toBe(false);
  });

  test('test_sandwich_leave_saturday_sunday: a weekend-only request has no days', () => {
    const scenario = new SandwichScenario();
    const leave = scenario.create({
      requestDateFrom: '2025-01-18',
      requestDateTo: '2025-01-19',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(0);
    expect(scenario.flag(leave.id)).toBe(false);
  });

  test('test_sandwich_leave_saturday and test_sandwich_leave_sunday: single weekend days', () => {
    const scenario = new SandwichScenario();
    const saturday = scenario.create({
      requestDateFrom: '2025-01-18',
      requestDateTo: '2025-01-18',
    });
    const sunday = scenario.create({
      requestDateFrom: '2025-01-19',
      requestDateTo: '2025-01-19',
    });
    expect(scenario.get(saturday.id).numberOfDays).toBe(0);
    expect(scenario.get(sunday.id).numberOfDays).toBe(0);
    expect(scenario.flag(saturday.id)).toBe(false);
    expect(scenario.flag(sunday.id)).toBe(false);
  });

  test('test_sandwich_leave_3days_with_public_holidays: the holiday inside counts', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-01-29');
    const leave = scenario.create({
      requestDateFrom: '2025-01-28',
      requestDateTo: '2025-01-30',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(3);
    expect(scenario.flag(leave.id)).toBe(true);
  });

  test('test_sandwich_leave_2days_stop_with_public_holidays: trailing holiday is subtracted', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-01-29');
    const leave = scenario.create({
      requestDateFrom: '2025-01-28',
      requestDateTo: '2025-01-29',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(1);
    expect(scenario.flag(leave.id)).toBe(false);
  });

  test('test_sandwich_leave_2days_start_with_public_holidays: leading holiday is subtracted', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-01-29');
    const leave = scenario.create({
      requestDateFrom: '2025-01-29',
      requestDateTo: '2025-01-30',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(1);
    expect(scenario.flag(leave.id)).toBe(false);
  });

  test('test_sandwich_leave_public_holidays: a holiday-only request has no days', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-01-29');
    const leave = scenario.create({
      requestDateFrom: '2025-01-29',
      requestDateTo: '2025-01-29',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(0);
    expect(scenario.flag(leave.id)).toBe(false);
  });

  test('test_sandwich_in_two_weeks: a two-week request adds the surrounding edges', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-01-29');
    const leave = scenario.create({
      requestDateFrom: '2025-01-18',
      requestDateTo: '2025-02-01',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(12);
    expect(scenario.flag(leave.id)).toBe(true);
  });

  test('test_sandwich_in_two_part_1 and _2: a leave links the one after the holiday', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-01-29');
    const before = scenario.create({
      requestDateFrom: '2025-01-28',
      requestDateTo: '2025-01-28',
    });
    const after = scenario.create({
      requestDateFrom: '2025-01-30',
      requestDateTo: '2025-01-30',
    });
    expect(scenario.get(before.id).numberOfDays).toBe(1);
    expect(scenario.flag(before.id)).toBe(false);
    expect(scenario.get(after.id).numberOfDays).toBe(2);
    expect(scenario.flag(after.id)).toBe(true);
  });

  test('test_sandwich_in_two_weeks_in_two: the later leave extends back to the earlier', () => {
    const scenario = new SandwichScenario();
    const before = scenario.create({
      requestDateFrom: '2025-01-18',
      requestDateTo: '2025-01-24',
    });
    const after = scenario.create({
      requestDateFrom: '2025-01-27',
      requestDateTo: '2025-02-01',
    });
    expect(scenario.get(before.id).numberOfDays).toBe(5);
    expect(scenario.flag(before.id)).toBe(false);
    expect(scenario.get(after.id).numberOfDays).toBe(7);
    expect(scenario.flag(after.id)).toBe(true);
  });

  test('test_long_sandwich_leave: a trailing weekend is not charged', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-08-15');
    const leave = scenario.create({
      requestDateFrom: '2025-08-13',
      requestDateTo: '2025-08-17',
    });
    expect(scenario.get(leave.id).numberOfDays).toBe(2);
  });

  test('test_sandwich_leave_with_utc_full_day_public_holiday: the holiday is read in the company timezone', () => {
    const scenario = new SandwichScenario();
    scenario.companyTimezones.set(1n, 'Asia/Kolkata');
    scenario.holidays.push({
      id: 99n,
      companyId: 1n,
      dateFrom: new Date('2025-03-11T18:30:00Z'),
      dateTo: new Date('2025-03-12T18:29:59Z'),
    });
    const before = scenario.create({
      requestDateFrom: '2025-03-11',
      requestDateTo: '2025-03-11',
    });
    const after = scenario.create({
      requestDateFrom: '2025-03-13',
      requestDateTo: '2025-03-13',
    });
    expect(scenario.get(before.id).numberOfDays).toBe(1);
    expect(scenario.flag(before.id)).toBe(false);
    expect(scenario.get(after.id).numberOfDays).toBe(2);
    expect(scenario.flag(after.id)).toBe(true);
  });
});
