import { describe, expect, test } from 'bun:test';

import { SandwichScenario } from './fixtures';

// Odoo 20 source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py
// Odoo cases: addons/l10n_in_hr_holidays/tests/test_sandwich_leave.py
// test_sandwich_leave_weekend_only_policy,
// test_sandwich_leave_public_holiday_only_policy and
// test_sandwich_leave_public_holiday_as_working_day.

describe('sandwich policies (test_sandwich_leave.py)', () => {
  test('weekend only: weekends count, public holidays between do not', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2026-01-16');
    const weekendLeave = scenario.create({
      sandwichPolicy: 'weekend',
      requestDateFrom: '2026-01-15',
      requestDateTo: '2026-01-19',
    });
    expect(scenario.get(weekendLeave.id).numberOfDays).toBe(4);
    expect(scenario.flag(weekendLeave.id)).toBe(true);

    scenario.addHoliday('2026-02-13');
    // Starting on a public holiday: the forward walk stops on Monday, so the
    // weekend after the holiday is not charged.
    const fromHoliday = scenario.create({
      sandwichPolicy: 'weekend',
      requestDateFrom: '2026-02-13',
      requestDateTo: '2026-02-16',
    });
    expect(scenario.get(fromHoliday.id).numberOfDays).toBe(1);
    expect(scenario.flag(fromHoliday.id)).toBe(false);

    // A public holiday between two leaves keeps the link, but only the weekend
    // days of the gap are charged.
    scenario.create({
      sandwichPolicy: 'weekend',
      employeeId: 20n,
      requestDateFrom: '2026-02-12',
      requestDateTo: '2026-02-12',
    });
    const monday = scenario.create({
      sandwichPolicy: 'weekend',
      employeeId: 20n,
      requestDateFrom: '2026-02-16',
      requestDateTo: '2026-02-16',
    });
    expect(scenario.get(monday.id).numberOfDays).toBe(3);
    expect(scenario.flag(monday.id)).toBe(true);
  });

  test('public holiday only: holidays count, weekends do not', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2026-01-16');
    const holidayLeave = scenario.create({
      sandwichPolicy: 'public_holiday',
      requestDateFrom: '2026-01-15',
      requestDateTo: '2026-01-19',
    });
    expect(scenario.get(holidayLeave.id).numberOfDays).toBe(3);
    expect(scenario.flag(holidayLeave.id)).toBe(true);

    scenario.addHoliday('2026-02-13');
    // Ending on the weekend: walking back reaches the public holiday, which is
    // not charged at the edge, so only Thursday counts.
    const untilSunday = scenario.create({
      sandwichPolicy: 'public_holiday',
      requestDateFrom: '2026-02-12',
      requestDateTo: '2026-02-15',
    });
    expect(scenario.get(untilSunday.id).numberOfDays).toBe(1);
    expect(scenario.flag(untilSunday.id)).toBe(false);
  });

  test('public holidays included in duration are working days', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2026-05-15');
    const including = scenario.create({
      includePublicHolidaysInDuration: true,
      requestDateFrom: '2026-05-15',
      requestDateTo: '2026-05-18',
    });
    expect(scenario.get(including.id).numberOfDays).toBe(4);
    expect(scenario.flag(including.id)).toBe(true);

    const excluding = scenario.create({
      requestDateFrom: '2026-05-15',
      requestDateTo: '2026-05-18',
    });
    expect(scenario.get(excluding.id).numberOfDays).toBe(1);
    expect(scenario.flag(excluding.id)).toBe(false);
  });
});
