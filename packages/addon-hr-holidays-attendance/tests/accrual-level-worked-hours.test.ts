import { describe, expect, test } from 'bun:test';

import {
  checkWorkedHours,
  computeFrequency,
  computeYearlyGain,
  getHourlyFrequencies,
  WORKED_HOURS_FREQUENCY,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_leave_accrual_plan_level.py:9-47.
// Odoo cases: tests/test_accrual_allocations.py test_frequency_hourly_attendance
// and test_accrual_allocation_based_on_attendance create worked_hours levels.

describe('checkWorkedHours (_check_worked_hours, :17-26)', () => {
  test('worked hours cannot accrue at the start of the period', () => {
    expect(checkWorkedHours({ frequency: WORKED_HOURS_FREQUENCY, accruedGainTime: 'start' })).toBe(
      "You can't base accrued time on hours worked, because time is accrued at the start of the period.",
    );
  });

  test('other combinations are valid', () => {
    expect(
      checkWorkedHours({ frequency: WORKED_HOURS_FREQUENCY, accruedGainTime: 'end' }),
    ).toBeNull();
    expect(checkWorkedHours({ frequency: 'hourly', accruedGainTime: 'start' })).toBeNull();
  });
});

describe('computeFrequency (_compute_frequency, :28-32)', () => {
  test('start-of-period accrual falls back to hourly', () => {
    expect(computeFrequency({ frequency: WORKED_HOURS_FREQUENCY, accruedGainTime: 'start' })).toBe(
      'hourly',
    );
    expect(computeFrequency({ frequency: WORKED_HOURS_FREQUENCY, accruedGainTime: 'end' })).toBe(
      WORKED_HOURS_FREQUENCY,
    );
    expect(computeFrequency({ frequency: 'daily', accruedGainTime: 'start' })).toBe('daily');
  });
});

describe('computeYearlyGain (_compute_yearly_gain, :34-43)', () => {
  test('worked-hours levels estimate 52 weeks of the company schedule', () => {
    expect(
      computeYearlyGain({
        frequency: WORKED_HOURS_FREQUENCY,
        addedValue: 1,
        hoursPerWeek: 40,
        baseYearlyGain: 0,
      }),
    ).toBe(2080);
    expect(
      computeYearlyGain({
        frequency: 'daily',
        addedValue: 1,
        hoursPerWeek: 40,
        baseYearlyGain: 7,
      }),
    ).toBe(7);
  });
});

describe('getHourlyFrequencies (_get_hourly_frequencies, :45-47)', () => {
  test('appends worked_hours to the base list', () => {
    expect(getHourlyFrequencies(['hourly', 'daily'])).toEqual(['hourly', 'daily', 'worked_hours']);
    expect(getHourlyFrequencies([])).toEqual(['worked_hours']);
  });
});
