// Pure ports of Odoo 20 hr.leave.allocation accrual gain and carry-over.
// The accrual cron loop, its writes and the resource calendar reads stay in
// the caller: the work-entry prorata, hours per day and consumed leaves are
// inputs.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py
//   _add_days_to_allocation    :499-529
//   _get_period_added_duration :640-658
//   _process_carryover_date   :672-697
//   _init_accrual_calls       :756-780
//   _get_accrual_allocation_data :917-938

import {
  addCalendarDays,
  addMonths,
  type CalendarDate,
  calendarDaysBetween,
  minCalendarDate,
} from './date-utils';
import { getNextDate, getStartDate } from './accrual-level-dates';
import type { AccrualLevelValues, AddedValueType } from './accrual-level-types';
import type { AccrualData } from './allocation-dates';
import { convertToTypeRequestUnit, type DurationUnit } from './allocation-duration';
import { computeLvlsBoundaries, getNextLvlStart } from './allocation-accrual-levels';
import type { TransitionMode } from './allocation-accrual-levels';

/**
 * _get_period_added_duration: the duration earned over an accrual period, in
 * the allocation unit. added_value times the work-entry prorata; a partial
 * period is prorated on its number of days unless the plan is based on worked
 * time.
 */
export function computePeriodAddedDuration(values: {
  readonly workEntryProrata: number;
  readonly addedValue: number;
  readonly addedValueType: AddedValueType;
  readonly typeRequestUnit: DurationUnit;
  readonly hoursPerDay: number;
  readonly isBasedOnWorkedTime: boolean;
  readonly periodStart: CalendarDate;
  readonly startDate: CalendarDate;
  readonly periodEnd: CalendarDate;
  readonly endDate: CalendarDate;
}): number {
  const addedValue = values.workEntryProrata * values.addedValue;
  const addedDuration = convertToTypeRequestUnit({
    duration: addedValue,
    durationUnit: values.addedValueType,
    typeRequestUnit: values.typeRequestUnit,
    hoursPerDay: values.hoursPerDay,
  });
  let periodProrata = 1;
  if (
    (values.periodStart !== values.startDate || values.periodEnd !== values.endDate) &&
    !values.isBasedOnWorkedTime
  ) {
    const periodDays = calendarDaysBetween(values.periodStart, values.periodEnd) + 1;
    const days = calendarDaysBetween(values.startDate, values.endDate) + 1;
    periodProrata = periodDays ? Math.min(1, days / periodDays) : 1;
  }
  return addedDuration * periodProrata;
}

/** Accrual data with the consumed leaves resolved, as _add_days_to_allocation needs. */
export type AccrualBalanceData = AccrualData & { readonly leavesTaken: number };

/**
 * _add_days_to_allocation: add the gain of an accrual period, capped by the
 * yearly cap of the level and by its balance cap (maximum_leave on
 * allocated_duration - leaves_taken). Updates allocated_duration,
 * yearly_accrued_duration and last_accrual.
 */
export function addDaysToAllocation(values: {
  readonly allocationData: AccrualBalanceData;
  readonly level: AccrualLevelValues;
  readonly workEntryProrata: number;
  readonly typeRequestUnit: DurationUnit;
  readonly hoursPerDay: number;
  readonly isBasedOnWorkedTime: boolean;
  readonly periodStart: CalendarDate;
  readonly periodEnd: CalendarDate;
  readonly startDate: CalendarDate;
  readonly endDate: CalendarDate;
}): AccrualData {
  const data: AccrualData = { ...values.allocationData };
  let addedDuration = computePeriodAddedDuration({
    workEntryProrata: values.workEntryProrata,
    addedValue: values.level.addedValue,
    addedValueType: values.level.addedValueType,
    typeRequestUnit: values.typeRequestUnit,
    hoursPerDay: values.hoursPerDay,
    isBasedOnWorkedTime: values.isBasedOnWorkedTime,
    periodStart: values.periodStart,
    startDate: values.startDate,
    periodEnd: values.periodEnd,
    endDate: values.endDate,
  });
  if (values.level.capAccruedTimeYearly) {
    const maximumLeaveYearly = convertToTypeRequestUnit({
      duration: values.level.maximumLeaveYearly,
      durationUnit: values.level.addedValueType,
      typeRequestUnit: values.typeRequestUnit,
      hoursPerDay: values.hoursPerDay,
    });
    const yearlyRemaining = Math.max(0, maximumLeaveYearly - data.yearlyAccruedDuration);
    addedDuration = Math.min(addedDuration, yearlyRemaining);
  }
  if (values.level.capAccruedTime) {
    const levelMaxLeave = convertToTypeRequestUnit({
      duration: values.level.maximumLeave,
      durationUnit: values.level.addedValueType,
      typeRequestUnit: values.typeRequestUnit,
      hoursPerDay: values.hoursPerDay,
    });
    const cappedTotalBalance = values.allocationData.leavesTaken + levelMaxLeave;
    addedDuration = Math.min(addedDuration, cappedTotalBalance - data.allocatedDuration);
  }
  data.allocatedDuration += addedDuration;
  data.yearlyAccruedDuration += addedDuration;
  data.lastAccrual = data.nextcall;
  return data;
}

/**
 * _process_carryover_date: apply the carry-over policy of the level. Unused
 * time is lost, kept, or kept up to max_carriedover_duration; with
 * accrual_validity the carried time expires after the validity period.
 */
export function processCarryoverDate(values: {
  readonly allocationData: AccrualBalanceData;
  readonly level: Pick<
    AccrualLevelValues,
    | 'actionWithUnusedAccruals'
    | 'carryoverOptions'
    | 'maxCarriedoverDuration'
    | 'addedValueType'
    | 'accrualValidity'
    | 'accrualValidityType'
    | 'accrualValidityCount'
  >;
  readonly canBeCarryover: boolean;
  readonly carryoverDate: CalendarDate;
  readonly typeRequestUnit: DurationUnit;
  readonly hoursPerDay: number;
}): AccrualData {
  const data: AccrualData = { ...values.allocationData };
  const { level } = values;
  if (level.actionWithUnusedAccruals === 'lost' || !values.canBeCarryover) {
    data.allocatedDuration = values.allocationData.leavesTaken;
  } else {
    if (level.accrualValidity) {
      data.carriedOverDaysExpirationDate =
        level.accrualValidityType === 'month'
          ? addMonths(values.carryoverDate, level.accrualValidityCount)
          : addCalendarDays(values.carryoverDate, level.accrualValidityCount);
    }
    if (level.carryoverOptions === 'limited') {
      const leftAllocatedDuration =
        values.allocationData.allocatedDuration - values.allocationData.leavesTaken;
      const maxCarriedoverDuration = convertToTypeRequestUnit({
        duration: level.maxCarriedoverDuration,
        durationUnit: level.addedValueType,
        typeRequestUnit: values.typeRequestUnit,
        hoursPerDay: values.hoursPerDay,
      });
      const carriedoverDuration = Math.min(maxCarriedoverDuration, leftAllocatedDuration);
      data.allocatedDuration = carriedoverDuration + values.allocationData.leavesTaken;
    }
  }
  data.previousCarryoverAllocatedDuration = data.allocatedDuration;
  return data;
}

/**
 * _init_accrual_calls: initialize last_accrual, lastcall and nextcall for a
 * first accrual run. lastcall is the start of the first level; nextcall is the
 * same date when accruing at the start, else the first accrual, carry-over or
 * level transition date.
 */
export function initAccrualCalls(values: {
  readonly dateFrom: CalendarDate;
  readonly levels: readonly AccrualLevelValues[];
  readonly accruedGainTime: 'start' | 'end';
  readonly canBeCarryover: boolean;
  readonly transitionMode: TransitionMode;
  /** _get_next_carryover_date(lastcall), when carry-over applies. */
  readonly carryoverDate?: CalendarDate | null;
}): Pick<AccrualData, 'lastAccrual' | 'lastcall' | 'nextcall'> {
  if (values.levels.length === 0) {
    return { lastAccrual: null, lastcall: null, nextcall: null };
  }
  const firstLevel = values.levels[0];
  const lastcall = getStartDate(firstLevel, values.dateFrom);
  let nextcall: CalendarDate;
  if (values.accruedGainTime === 'start') {
    nextcall = lastcall;
  } else {
    nextcall = getNextDate(firstLevel, lastcall);
    if (values.canBeCarryover && values.carryoverDate) {
      nextcall = minCalendarDate(values.carryoverDate, nextcall);
    }
    if (values.levels.length > 1) {
      const boundaries = computeLvlsBoundaries({
        dateFrom: values.dateFrom,
        transitionMode: values.transitionMode,
        levels: values.levels,
      });
      const secondLevelStart = getNextLvlStart({ levelIdx: 0, boundaries });
      if (secondLevelStart) nextcall = minCalendarDate(secondLevelStart, nextcall);
    }
  }
  return { lastAccrual: null, lastcall, nextcall };
}

/**
 * _get_accrual_allocation_data: the accrual data read from the allocation
 * fields; leaves_taken stays null until the caller fetches it.
 */
export function getAccrualAllocationData(values: {
  readonly lastAccrual: CalendarDate | null;
  readonly lastcall: CalendarDate | null;
  readonly nextcall: CalendarDate | null;
  readonly numberOfDays: number;
  readonly yearlyAccruedDays: number;
  readonly carriedOverDaysExpirationDate: CalendarDate | null;
  readonly previousCarryoverNumberOfDays: number;
  readonly typeRequestUnit: DurationUnit;
  readonly hoursPerDay: number;
}): AccrualData {
  const convert = (duration: number) =>
    convertToTypeRequestUnit({
      duration,
      durationUnit: 'day',
      typeRequestUnit: values.typeRequestUnit,
      hoursPerDay: values.hoursPerDay,
    });
  return {
    lastAccrual: values.lastAccrual,
    lastcall: values.lastcall,
    nextcall: values.nextcall,
    allocatedDuration: convert(values.numberOfDays),
    yearlyAccruedDuration: convert(values.yearlyAccruedDays),
    carriedOverDaysExpirationDate: values.carriedOverDaysExpirationDate,
    previousCarryoverAllocatedDuration: convert(values.previousCarryoverNumberOfDays),
    leavesTaken: null,
  };
}
