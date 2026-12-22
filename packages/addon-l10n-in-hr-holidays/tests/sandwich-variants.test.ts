import { describe, expect, test } from 'bun:test';

import { SandwichScenario } from './fixtures';

// Odoo 20 source: odoo-old/addons/l10n_in_hr_holidays/models/hr_leave.py
// Odoo cases: addons/l10n_in_hr_holidays/tests/test_sandwich_leave.py
// Base durations are the ones Odoo's hr_holidays _get_durations gives for the
// same request, passed explicitly where a half day or an hour is involved.

describe('sandwich leave variants (test_sandwich_leave.py)', () => {
  test('test_sandwich_for_half_day_spanning_weekend_without_fullday', () => {
    const scenario = new SandwichScenario();
    const leave = scenario.create(
      {
        requestUnit: 'half_day',
        requestDateFrom: '2025-12-12',
        requestDateTo: '2025-12-15',
        requestDateFromPeriod: 'pm',
        requestDateToPeriod: 'am',
        defaultHours: 16,
      },
      { days: 1, hours: 4 },
    );
    expect(scenario.get(leave.id).numberOfDays).toBe(1);
    expect(scenario.flag(leave.id)).toBe(false);
  });

  test('test_sandwich_for_half_day_spanning_weekend', () => {
    const scenario = new SandwichScenario();
    const leave = scenario.create(
      {
        requestUnit: 'half_day',
        requestDateFrom: '2025-12-12',
        requestDateTo: '2025-12-15',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'pm',
        defaultHours: 16,
      },
      { days: 1, hours: 8 },
    );
    expect(scenario.get(leave.id).numberOfDays).toBe(4);
    expect(scenario.flag(leave.id)).toBe(true);
  });

  test('test_sandwich_for_half_day_full_then_partial', () => {
    const scenario = new SandwichScenario();
    const before = scenario.create(
      {
        requestUnit: 'half_day',
        requestDateFrom: '2025-12-12',
        requestDateTo: '2025-12-12',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'pm',
      },
      { days: 1, hours: 8 },
    );
    const after = scenario.create(
      {
        requestUnit: 'half_day',
        requestDateFrom: '2025-12-15',
        requestDateTo: '2025-12-15',
        requestDateFromPeriod: 'am',
        requestDateToPeriod: 'pm',
      },
      { days: 1, hours: 8 },
    );
    expect(scenario.get(before.id).numberOfDays).toBe(1);
    expect(scenario.flag(before.id)).toBe(false);
    expect(scenario.get(after.id).numberOfDays).toBe(3);
    expect(scenario.flag(after.id)).toBe(true);

    scenario.update(after.id, {
      requestDateFromPeriod: 'pm',
      requestDateToPeriod: 'pm',
    });
    scenario.recompute(after.id, { days: 0.5, hours: 4 });
    expect(scenario.get(after.id).numberOfDays).toBe(0.5);
    expect(scenario.flag(after.id)).toBe(false);
  });

  test('test_sandwich_for_work_entry_type_hours', () => {
    const scenario = new SandwichScenario();
    const before = scenario.create(
      {
        requestUnit: 'hour',
        requestDateFrom: '2025-01-24',
        requestDateTo: '2025-01-24',
      },
      { days: 1, hours: 8 },
    );
    const after = scenario.create(
      {
        requestUnit: 'hour',
        requestDateFrom: '2025-01-27',
        requestDateTo: '2025-01-27',
      },
      { days: 1, hours: 8 },
    );
    expect(scenario.get(before.id).numberOfHours).toBe(8);
    expect(scenario.flag(before.id)).toBe(false);
    expect(scenario.get(after.id).numberOfHours).toBe(24);
    expect(scenario.flag(after.id)).toBe(true);
  });

  test('test_partial_hour_leave_not_counted', () => {
    const scenario = new SandwichScenario();
    const partial = scenario.create(
      {
        requestUnit: 'hour',
        requestDateFrom: '2025-01-24',
        requestDateTo: '2025-01-24',
      },
      { days: 0.5, hours: 4 },
    );
    const monday = scenario.create(
      {
        requestUnit: 'hour',
        requestDateFrom: '2025-01-27',
        requestDateTo: '2025-01-27',
      },
      { days: 1, hours: 8 },
    );
    expect(scenario.get(partial.id).numberOfHours).toBe(4);
    expect(scenario.flag(partial.id)).toBe(false);
    expect(scenario.get(monday.id).numberOfHours).toBe(8);
    expect(scenario.flag(monday.id)).toBe(false);

    const friday = scenario.create(
      {
        requestUnit: 'hour',
        requestDateFrom: '2025-01-17',
        requestDateTo: '2025-01-17',
      },
      { days: 1, hours: 8 },
    );
    const nextMonday = scenario.create(
      {
        requestUnit: 'hour',
        requestDateFrom: '2025-01-20',
        requestDateTo: '2025-01-20',
      },
      { days: 1, hours: 8 },
    );
    expect(scenario.get(friday.id).numberOfHours).toBe(8);
    expect(scenario.flag(friday.id)).toBe(false);
    expect(scenario.get(nextMonday.id).numberOfHours).toBe(24);
    expect(scenario.flag(nextMonday.id)).toBe(true);
  });

  test('test_sandwich_for_two_different_work_entry_type', () => {
    const scenario = new SandwichScenario();
    const before = scenario.create({
      isSandwichLeave: false,
      requestDateFrom: '2025-01-24',
      requestDateTo: '2025-01-24',
    });
    const after = scenario.create({
      requestDateFrom: '2025-01-27',
      requestDateTo: '2025-01-27',
    });
    expect(scenario.get(before.id).numberOfDays).toBe(1);
    expect(scenario.flag(before.id)).toBe(false);
    expect(scenario.get(after.id).numberOfDays).toBe(1);
    expect(scenario.flag(after.id)).toBe(false);

    // The earlier leave type becomes sandwich-enabled: the later leave grows.
    scenario.update(before.id, { isSandwichLeave: true });
    scenario.recompute(after.id);
    expect(scenario.get(after.id).numberOfDays).toBe(3);
  });

  test('test_bidirectional_sandwich_leave', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-07-09');
    const before = scenario.create({
      requestDateFrom: '2025-07-03',
      requestDateTo: '2025-07-04',
    });
    const after = scenario.create({
      requestDateFrom: '2025-07-10',
      requestDateTo: '2025-07-11',
    });
    expect(scenario.get(before.id).numberOfDays).toBe(2);
    expect(scenario.get(after.id).numberOfDays).toBe(2);
    const middle = scenario.create({
      requestDateFrom: '2025-07-07',
      requestDateTo: '2025-07-08',
    });
    expect(scenario.get(middle.id).numberOfDays).toBe(5);
    expect(scenario.flag(middle.id)).toBe(true);
  });

  test('test_sandwich_when_linked_leave_refuse', () => {
    const scenario = new SandwichScenario();
    const before = scenario.create({
      requestDateFrom: '2025-07-11',
      requestDateTo: '2025-07-11',
    });
    const after = scenario.create({
      requestDateFrom: '2025-07-14',
      requestDateTo: '2025-07-14',
    });
    expect(scenario.get(after.id).numberOfDays).toBe(3);
    expect(scenario.flag(after.id)).toBe(true);

    scenario.setState(before.id, 'refuse');
    expect(scenario.get(after.id).numberOfDays).toBe(1);
    expect(scenario.flag(after.id)).toBe(false);
  });

  test('test_sandwich_when_linked_leave_delete', () => {
    const scenario = new SandwichScenario();
    const before = scenario.create({
      requestDateFrom: '2025-07-11',
      requestDateTo: '2025-07-11',
    });
    const after = scenario.create({
      requestDateFrom: '2025-07-14',
      requestDateTo: '2025-07-14',
    });
    expect(scenario.get(after.id).numberOfDays).toBe(3);

    scenario.unlink(before.id);
    expect(scenario.get(after.id).numberOfDays).toBe(1);
  });

  test('test_sandwich_leave_reapprove: approve and refuse refresh the neighbours', () => {
    const scenario = new SandwichScenario();
    scenario.addHoliday('2025-01-21');
    const fridayMonday = scenario.create({
      requestDateFrom: '2025-01-17',
      requestDateTo: '2025-01-20',
    });
    const wednesday = scenario.create({
      requestDateFrom: '2025-01-22',
      requestDateTo: '2025-01-22',
    });
    expect(scenario.get(fridayMonday.id).numberOfDays).toBe(4);
    expect(scenario.get(wednesday.id).numberOfDays).toBe(2);

    scenario.setState(fridayMonday.id, 'refuse');
    expect(scenario.get(wednesday.id).numberOfDays).toBe(1);

    scenario.setState(fridayMonday.id, 'validate');
    expect(scenario.get(fridayMonday.id).numberOfDays).toBe(5);
    expect(scenario.get(wednesday.id).numberOfDays).toBe(1);

    scenario.setState(wednesday.id, 'refuse');
    expect(scenario.get(fridayMonday.id).numberOfDays).toBe(4);

    scenario.setState(wednesday.id, 'validate');
    expect(scenario.get(fridayMonday.id).numberOfDays).toBe(4);
    expect(scenario.get(wednesday.id).numberOfDays).toBe(2);
  });
});
