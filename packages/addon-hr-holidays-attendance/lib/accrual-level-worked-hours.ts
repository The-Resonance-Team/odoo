// Pure parts of the hr_holidays_attendance hr.leave.accrual.level extension.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_leave_accrual_plan_level.py:9-47
// (pinned 67611077d3ee). The Selection field, the constraint registration and
// the base computes stay in the caller.

/** The frequency added by this addon: accrual per hour worked (:10). */
export const WORKED_HOURS_FREQUENCY = 'worked_hours';

export interface WorkedHoursCheckValues {
  readonly frequency: string;
  /** `accrued_gain_time`: 'start' or 'end'. */
  readonly accruedGainTime: string;
}

/**
 * `_check_worked_hours` (:17-26): Odoo's ValidationError message when a level
 * accrues per hour worked but accrues at the start of the period, else null.
 */
export function checkWorkedHours(values: WorkedHoursCheckValues): string | null {
  if (values.frequency === WORKED_HOURS_FREQUENCY && values.accruedGainTime === 'start') {
    return "You can't base accrued time on hours worked, because time is accrued at the start of the period.";
  }
  return null;
}

/**
 * `_compute_frequency` (:28-32): a level accruing at the start of the period
 * cannot stay on the worked-hours frequency; it falls back on 'hourly'.
 */
export function computeFrequency(values: {
  readonly frequency: string;
  readonly accruedGainTime: string;
}): string {
  if (values.accruedGainTime === 'start' && values.frequency === WORKED_HOURS_FREQUENCY) {
    return 'hourly';
  }
  return values.frequency;
}

export interface YearlyGainValues {
  readonly frequency: string;
  readonly addedValue: number;
  /** `self.env.company.resource_calendar_id.hours_per_week`. */
  readonly hoursPerWeek: number;
  /** The value the base `_compute_yearly_gain` produced. */
  readonly baseYearlyGain: number;
}

/**
 * `_compute_yearly_gain` (:34-43): worked-hours levels estimate a year as 52
 * weeks of the company schedule; every other level keeps the base value.
 */
export function computeYearlyGain(values: YearlyGainValues): number {
  if (values.frequency === WORKED_HOURS_FREQUENCY) {
    return values.addedValue * 52 * values.hoursPerWeek;
  }
  return values.baseYearlyGain;
}

/**
 * `_get_hourly_frequencies` (:45-47): the worked-hours frequency is hourly
 * too, appended after the base list.
 */
export function getHourlyFrequencies(base: readonly string[]): string[] {
  return [...base, WORKED_HOURS_FREQUENCY];
}
