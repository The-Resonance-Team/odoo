// Pure ports of Odoo 20 hr.leave.accrual.level accrual dates.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_accrual_plan_level.py
//   _get_hourly_frequencies :299-304
//   _get_next_date        :306-350
//   _get_previous_date    :352-398
//   _get_level_transition_date :400-410
//   _get_start_date       :415-422

import {
  addCalendarDays,
  addMonths,
  addYears,
  type CalendarDate,
  compareCalendarDates,
  nextWeekday,
  setDayOfMonth,
  setMonthDay,
} from './date-utils';
import type {
  AccrualFrequency,
  AccrualLevelDateValues,
  AccrualLevelValues,
} from './accrual-level-types';

const FREQUENCY_ERROR =
  'Your frequency selection is not correct: please choose a frequency between theses options:' +
  'Hourly, Daily, Weekly, Twice a month, Monthly, Twice a year and Yearly.';

/** _get_hourly_frequencies: frequencies accruing per hour instead of per period. */
export function getHourlyFrequencies(): readonly AccrualFrequency[] {
  return ['hourly'];
}

/**
 * _get_next_date: the first accrual date after last_call (excluded).
 * Month, day and weekday components follow dateutil's order: relative
 * months/days first, then the absolute day (clamped) or weekday.
 */
export function getNextDate(level: AccrualLevelDateValues, lastCall: CalendarDate): CalendarDate {
  if (level.frequency === 'hourly' || level.frequency === 'daily') {
    return addCalendarDays(lastCall, 1);
  }
  if (level.frequency === 'weekly') {
    return nextWeekday(addCalendarDays(lastCall, 1), Number(level.weekDay));
  }
  if (level.frequency === 'bimonthly') {
    const firstDate = setDayOfMonth(lastCall, Number(level.firstDay));
    const secondDate = setDayOfMonth(lastCall, Number(level.secondDay));
    if (compareCalendarDates(lastCall, firstDate) < 0) return firstDate;
    if (compareCalendarDates(lastCall, secondDate) < 0) return secondDate;
    return setDayOfMonth(addMonths(lastCall, 1), Number(level.firstDay));
  }
  if (level.frequency === 'monthly') {
    const date = setDayOfMonth(lastCall, Number(level.firstDay));
    if (compareCalendarDates(lastCall, date) < 0) return date;
    return setDayOfMonth(addMonths(lastCall, 1), Number(level.firstDay));
  }
  if (level.frequency === 'biyearly') {
    const firstDate = setMonthDay(lastCall, Number(level.firstMonth), Number(level.firstMonthDay));
    const secondDate = setMonthDay(
      lastCall,
      Number(level.secondMonth),
      Number(level.secondMonthDay),
    );
    if (compareCalendarDates(lastCall, firstDate) < 0) return firstDate;
    if (compareCalendarDates(lastCall, secondDate) < 0) return secondDate;
    return setMonthDay(
      addYears(lastCall, 1),
      Number(level.firstMonth),
      Number(level.firstMonthDay),
    );
  }
  if (level.frequency === 'yearly') {
    const date = setMonthDay(lastCall, Number(level.yearlyMonth), Number(level.yearlyDay));
    if (compareCalendarDates(lastCall, date) < 0) return date;
    return setMonthDay(addYears(lastCall, 1), Number(level.yearlyMonth), Number(level.yearlyDay));
  }
  throw new Error(FREQUENCY_ERROR);
}

/**
 * _get_previous_date: the last accrual date on or before last_call (included),
 * e.g. the 1st of the month for a monthly level.
 */
export function getPreviousDate(
  level: AccrualLevelDateValues,
  lastCall: CalendarDate,
): CalendarDate {
  if (level.frequency === 'hourly' || level.frequency === 'daily') {
    return lastCall;
  }
  if (level.frequency === 'weekly') {
    return nextWeekday(addCalendarDays(lastCall, -6), Number(level.weekDay));
  }
  if (level.frequency === 'bimonthly') {
    const firstDate = setDayOfMonth(lastCall, Number(level.firstDay));
    const secondDate = setDayOfMonth(lastCall, Number(level.secondDay));
    if (compareCalendarDates(lastCall, secondDate) >= 0) return secondDate;
    if (compareCalendarDates(lastCall, firstDate) >= 0) return firstDate;
    return setDayOfMonth(addMonths(lastCall, -1), Number(level.secondDay));
  }
  if (level.frequency === 'monthly') {
    const date = setDayOfMonth(lastCall, Number(level.firstDay));
    if (compareCalendarDates(lastCall, date) >= 0) return date;
    return setDayOfMonth(addMonths(lastCall, -1), Number(level.firstDay));
  }
  if (level.frequency === 'biyearly') {
    const firstDate = setMonthDay(lastCall, Number(level.firstMonth), Number(level.firstMonthDay));
    const secondDate = setMonthDay(
      lastCall,
      Number(level.secondMonth),
      Number(level.secondMonthDay),
    );
    if (compareCalendarDates(lastCall, secondDate) >= 0) return secondDate;
    if (compareCalendarDates(lastCall, firstDate) >= 0) return firstDate;
    return setMonthDay(
      addYears(lastCall, -1),
      Number(level.secondMonth),
      Number(level.secondMonthDay),
    );
  }
  if (level.frequency === 'yearly') {
    const yearDate = setMonthDay(lastCall, Number(level.yearlyMonth), Number(level.yearlyDay));
    if (compareCalendarDates(lastCall, yearDate) >= 0) return yearDate;
    return setMonthDay(addYears(lastCall, -1), Number(level.yearlyMonth), Number(level.yearlyDay));
  }
  throw new Error(FREQUENCY_ERROR);
}

/** _get_level_transition_date: allocation start plus the level start delay. */
export function getLevelTransitionDate(
  level: Pick<AccrualLevelValues, 'startType' | 'startCount'>,
  allocationStart: CalendarDate,
): CalendarDate {
  if (level.startType === 'month') return addMonths(allocationStart, level.startCount);
  if (level.startType === 'year') return addYears(allocationStart, level.startCount);
  return addCalendarDays(allocationStart, level.startCount);
}

/** _get_start_date: date_from plus the start delay (get_timedelta). */
export function getStartDate(
  level: Pick<AccrualLevelValues, 'startType' | 'startCount'>,
  dateFrom: CalendarDate,
): CalendarDate {
  return getLevelTransitionDate(level, dateFrom);
}
