// Plain record factories shared by the addon-hr-holidays tests.
import type { AccrualData, AccrualLevelValues } from '@odoo/addon-hr-holidays';

export function level(overrides: Partial<AccrualLevelValues> = {}): AccrualLevelValues {
  return {
    sequence: 0,
    startCount: 0,
    startType: 'day',
    milestoneDate: 'creation',
    addedValue: 1,
    addedValueType: 'day',
    frequency: 'daily',
    weekDay: '0',
    firstDay: '1',
    secondDay: '15',
    firstMonth: '1',
    firstMonthDay: '1',
    secondMonth: '7',
    secondMonthDay: '1',
    yearlyMonth: '1',
    yearlyDay: '1',
    capAccruedTime: false,
    maximumLeave: 0,
    capAccruedTimeYearly: false,
    maximumLeaveYearly: 0,
    actionWithUnusedAccruals: 'lost',
    carryoverOptions: 'unlimited',
    maxCarriedoverDuration: 0,
    accrualValidity: false,
    accrualValidityCount: 1,
    accrualValidityType: 'day',
    ...overrides,
  };
}

export function accrualData(
  overrides: Partial<Omit<AccrualData, 'leavesTaken'>> & { leavesTaken?: number } = {},
): AccrualData & { leavesTaken: number } {
  return {
    lastAccrual: null,
    lastcall: null,
    nextcall: null,
    allocatedDuration: 0,
    yearlyAccruedDuration: 0,
    carriedOverDaysExpirationDate: null,
    previousCarryoverAllocatedDuration: 0,
    leavesTaken: 0,
    ...overrides,
  };
}
