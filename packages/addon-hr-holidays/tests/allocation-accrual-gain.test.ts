import { describe, expect, test } from 'bun:test';
import {
  addDaysToAllocation,
  computePeriodAddedDuration,
  getAccrualAllocationData,
  initAccrualCalls,
  processCarryoverDate,
} from '@odoo/addon-hr-holidays';

import { accrualData, level } from './fixtures';

// Odoo 20 source: hr_leave_allocation.py:640-658 (_get_period_added_duration).
// Odoo case: test_accrual_allocations.py:test_period_prorata: a biyearly level
// accrues 10 days for the 184 day period 2020-07-01..2020-12-31, prorated by
// the accrued days.
describe('computePeriodAddedDuration', () => {
  const base = {
    workEntryProrata: 1,
    addedValue: 10,
    addedValueType: 'day' as const,
    typeRequestUnit: 'day' as const,
    hoursPerDay: 8,
    isBasedOnWorkedTime: false,
    periodStart: '2020-07-01',
    startDate: '2020-08-16',
    periodEnd: '2020-12-31',
    endDate: '2020-12-15',
  };

  test('a partial period is prorated on its days', () => {
    // 2020-08-16..2020-12-15 is 122 days of the 184 day period.
    expect(computePeriodAddedDuration(base)).toBeCloseTo((10 * 122) / 184, 10);
  });

  test('a full period is not prorated', () => {
    expect(
      computePeriodAddedDuration({
        ...base,
        startDate: '2020-07-01',
        endDate: '2020-12-31',
      }),
    ).toBe(10);
  });

  test('a worked-time plan skips the period prorata', () => {
    expect(computePeriodAddedDuration({ ...base, isBasedOnWorkedTime: true })).toBe(10);
  });

  test('the work entry prorata multiplies the added value', () => {
    expect(computePeriodAddedDuration({ ...base, workEntryProrata: 0.5 })).toBeCloseTo(
      (5 * 122) / 184,
      10,
    );
  });

  test('hours are converted into the allocation unit', () => {
    expect(
      computePeriodAddedDuration({
        ...base,
        addedValue: 8,
        addedValueType: 'hour',
        startDate: '2020-07-01',
        endDate: '2020-12-31',
      }),
    ).toBe(1);
  });
});

// Odoo 20 source: hr_leave_allocation.py:499-529 (_add_days_to_allocation).
// Odoo cases: test_accrual_allocations.py:test_check_max_value (balance cap of
// 1) and test_yearly_cap (yearly cap).
describe('addDaysToAllocation', () => {
  const base = {
    allocationData: accrualData({ nextcall: '2024-01-02', leavesTaken: 0 }),
    level: level(),
    workEntryProrata: 1,
    typeRequestUnit: 'day' as const,
    hoursPerDay: 8,
    isBasedOnWorkedTime: false,
    periodStart: '2024-01-01',
    periodEnd: '2024-01-01',
    startDate: '2024-01-01',
    endDate: '2024-01-01',
  };

  test('the gain is added to the allocated and yearly durations', () => {
    expect(addDaysToAllocation(base)).toMatchObject({
      allocatedDuration: 1,
      yearlyAccruedDuration: 1,
      lastAccrual: '2024-01-02',
    });
  });

  test('the yearly cap stops the gain', () => {
    const data = addDaysToAllocation({
      ...base,
      allocationData: accrualData({ nextcall: '2024-01-02', yearlyAccruedDuration: 9 }),
      level: level({ addedValue: 3, capAccruedTimeYearly: true, maximumLeaveYearly: 10 }),
    });
    expect(data.allocatedDuration).toBe(1);
    expect(data.yearlyAccruedDuration).toBe(10);
  });

  test('the balance cap stops the gain, counting the leaves taken', () => {
    const capped = addDaysToAllocation({
      ...base,
      allocationData: accrualData({ nextcall: '2024-01-02', allocatedDuration: 9 }),
      level: level({ addedValue: 3, capAccruedTime: true, maximumLeave: 10 }),
    });
    expect(capped.allocatedDuration).toBe(10);

    const withLeaves = addDaysToAllocation({
      ...base,
      allocationData: accrualData({
        nextcall: '2024-01-02',
        allocatedDuration: 9,
        leavesTaken: 5,
      }),
      level: level({ addedValue: 3, capAccruedTime: true, maximumLeave: 10 }),
    });
    expect(withLeaves.allocatedDuration).toBe(12);
  });
});

// Odoo 20 source: hr_leave_allocation.py:672-697 (_process_carryover_date).
// Odoo cases: test_accrual_allocations.py:test_unused_accrual_lost,
// test_unused_accrual_carried_over_2 and test_unused_accrual_carried_over_limit.
describe('processCarryoverDate', () => {
  const base = {
    allocationData: accrualData({ allocatedDuration: 12, leavesTaken: 3 }),
    level: level({ actionWithUnusedAccruals: 'all' }),
    canBeCarryover: true,
    carryoverDate: '2024-01-01',
    typeRequestUnit: 'day' as const,
    hoursPerDay: 8,
  };

  test('unused time is lost without carry-over', () => {
    expect(
      processCarryoverDate({ ...base, level: level({ actionWithUnusedAccruals: 'lost' }) }),
    ).toMatchObject({ allocatedDuration: 3, previousCarryoverAllocatedDuration: 3 });
    expect(processCarryoverDate({ ...base, canBeCarryover: false })).toMatchObject({
      allocatedDuration: 3,
    });
  });

  test('carried over time is kept', () => {
    expect(processCarryoverDate(base)).toMatchObject({
      allocatedDuration: 12,
      previousCarryoverAllocatedDuration: 12,
    });
  });

  test('a limited carry-over keeps at most the maximum', () => {
    expect(
      processCarryoverDate({
        ...base,
        allocationData: accrualData({ allocatedDuration: 25, leavesTaken: 0 }),
        level: level({
          actionWithUnusedAccruals: 'all',
          carryoverOptions: 'limited',
          maxCarriedoverDuration: 15,
        }),
      }),
    ).toMatchObject({ allocatedDuration: 15, previousCarryoverAllocatedDuration: 15 });
    // Under the maximum nothing changes.
    expect(
      processCarryoverDate({
        ...base,
        level: level({
          actionWithUnusedAccruals: 'all',
          carryoverOptions: 'limited',
          maxCarriedoverDuration: 15,
        }),
      }),
    ).toMatchObject({ allocatedDuration: 12 });
  });

  test('carried over time expires after the validity period', () => {
    expect(
      processCarryoverDate({
        ...base,
        level: level({
          actionWithUnusedAccruals: 'all',
          accrualValidity: true,
          accrualValidityType: 'month',
          accrualValidityCount: 3,
        }),
      }).carriedOverDaysExpirationDate,
    ).toBe('2024-04-01');
    expect(
      processCarryoverDate({
        ...base,
        level: level({
          actionWithUnusedAccruals: 'all',
          accrualValidity: true,
          accrualValidityType: 'day',
          accrualValidityCount: 10,
        }),
      }).carriedOverDaysExpirationDate,
    ).toBe('2024-01-11');
  });
});

// Odoo 20 source: hr_leave_allocation.py:756-780 (_init_accrual_calls).
// Odoo case: test_accrual_allocations.py:test_frequency_weekly (date_from
// 2021-09-03, weekly level starting 1 day after, carry-over at allocation).
describe('initAccrualCalls', () => {
  const weekly = level({ startCount: 1, frequency: 'weekly' });

  test('accruing at the start sets nextcall to the level start', () => {
    expect(
      initAccrualCalls({
        dateFrom: '2021-09-03',
        levels: [weekly],
        accruedGainTime: 'start',
        canBeCarryover: true,
        transitionMode: 'immediately',
        carryoverDate: '2022-09-03',
      }),
    ).toEqual({ lastAccrual: null, lastcall: '2021-09-04', nextcall: '2021-09-04' });
  });

  test('accruing at the end sets the first accrual, carry-over or transition date', () => {
    expect(
      initAccrualCalls({
        dateFrom: '2021-09-03',
        levels: [weekly],
        accruedGainTime: 'end',
        canBeCarryover: true,
        transitionMode: 'immediately',
        carryoverDate: '2022-09-03',
      }),
    ).toEqual({ lastAccrual: null, lastcall: '2021-09-04', nextcall: '2021-09-06' });

    // The carry-over date can come first.
    expect(
      initAccrualCalls({
        dateFrom: '2024-01-01',
        levels: [level({ frequency: 'weekly' })],
        accruedGainTime: 'end',
        canBeCarryover: true,
        transitionMode: 'immediately',
        carryoverDate: '2024-01-01',
      }).nextcall,
    ).toBe('2024-01-01');
  });

  test('the next level start is taken into account', () => {
    expect(
      initAccrualCalls({
        dateFrom: '2025-07-08',
        levels: [weekly, level({ startCount: 3, frequency: 'weekly' })],
        accruedGainTime: 'end',
        canBeCarryover: false,
        transitionMode: 'immediately',
      }).nextcall,
    ).toBe('2025-07-11');
  });
});

// Odoo 20 source: hr_leave_allocation.py:917-938 (_get_accrual_allocation_data).
describe('getAccrualAllocationData', () => {
  test('the stored durations are converted into the allocation unit', () => {
    expect(
      getAccrualAllocationData({
        lastAccrual: '2024-01-01',
        lastcall: '2024-01-01',
        nextcall: '2024-01-02',
        numberOfDays: 2,
        yearlyAccruedDays: 1,
        carriedOverDaysExpirationDate: null,
        previousCarryoverNumberOfDays: 0.5,
        typeRequestUnit: 'hour',
        hoursPerDay: 8,
      }),
    ).toEqual({
      lastAccrual: '2024-01-01',
      lastcall: '2024-01-01',
      nextcall: '2024-01-02',
      allocatedDuration: 16,
      yearlyAccruedDuration: 8,
      carriedOverDaysExpirationDate: null,
      previousCarryoverAllocatedDuration: 4,
      leavesTaken: null,
    });
  });
});
