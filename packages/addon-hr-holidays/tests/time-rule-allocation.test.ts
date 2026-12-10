import { describe, expect, test } from 'bun:test';

import { planAllocationCredits, sortAllocationsByExpiration } from '../index';
import type { AllocationCreditRow } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_time_rule.py
//   _apply_allocation_credits aggregation :133-168, allocation sort :181,
//   deficit target :209-213, log values :230-241.

const rowOf = (overrides: Partial<AllocationCreditRow> = {}): AllocationCreditRow => ({
  employeeId: 1n,
  rule: { leaveCompensationRate: 1, allocationTypeId: 10n },
  hours: 8,
  source: { model: 'hr.leave', id: 1n, date: '2024-01-10' },
  ...overrides,
});

describe('planAllocationCredits (:133-168, :230-241)', () => {
  test('excess hours become allocation days at the compensation rate', () => {
    const plan = planAllocationCredits({
      excess: [rowOf()],
      deficit: [],
      hoursPerDay: new Map([['1:2024-01-10', 8]]),
    });
    expect(plan.excess).toEqual([
      { employeeId: 1n, allocationTypeId: 10n, days: 1, earliestSourceDate: '2024-01-10' },
    ]);
    expect(plan.deficit).toEqual([]);
    expect(plan.logs).toEqual([
      {
        sourceModel: 'hr.leave',
        sourceId: 1n,
        employeeId: 1n,
        allocationTypeId: 10n,
        days: 1,
      },
    ]);
  });

  test('a missing or zero hours per day means 8.0', () => {
    const days = (hoursPerDay: Map<string, number>) =>
      planAllocationCredits({ excess: [rowOf()], deficit: [], hoursPerDay }).excess[0]!.days;
    expect(days(new Map())).toBe(1);
    expect(days(new Map([['1:2024-01-10', 0]]))).toBe(1);
    expect(days(new Map([['1:2024-01-10', 4]]))).toBe(2);
  });

  test('rows aggregate per employee and type, keeping the earliest source date', () => {
    const plan = planAllocationCredits({
      excess: [
        rowOf(),
        rowOf({
          rule: { leaveCompensationRate: 0.5, allocationTypeId: 10n },
          hours: 4,
          source: { model: 'hr.leave', id: 2n, date: '2024-01-08' },
        }),
      ],
      deficit: [
        rowOf({
          hours: 2,
          source: { model: 'hr.leave', id: 3n, date: '2024-01-12' },
        }),
      ],
      hoursPerDay: new Map([
        ['1:2024-01-10', 8],
        ['1:2024-01-08', 8],
        ['1:2024-01-12', 8],
      ]),
    });
    expect(plan.excess).toEqual([
      { employeeId: 1n, allocationTypeId: 10n, days: 1.25, earliestSourceDate: '2024-01-08' },
    ]);
    expect(plan.deficit).toEqual([
      { employeeId: 1n, allocationTypeId: 10n, days: 0.25, earliestSourceDate: '2024-01-08' },
    ]);
    expect(plan.logs.map((log) => log.days)).toEqual([1, 0.25, -0.25]);
  });

  test('excess and deficit of one key are kept apart, not netted', () => {
    const plan = planAllocationCredits({
      excess: [rowOf()],
      deficit: [rowOf({ source: { model: 'hr.leave', id: 2n, date: '2024-01-10' } })],
      hoursPerDay: new Map([['1:2024-01-10', 8]]),
    });
    expect(plan.excess[0]!.days).toBe(1);
    expect(plan.deficit[0]!.days).toBe(1);
    expect(plan.logs.map((log) => log.days)).toEqual([1, -1]);
  });

  test('a log whose amounts cancel is dropped', () => {
    const plan = planAllocationCredits({
      excess: [rowOf()],
      deficit: [rowOf()],
      hoursPerDay: new Map([['1:2024-01-10', 8]]),
    });
    expect(plan.logs).toEqual([]);
  });

  test('logs aggregate per source record', () => {
    const plan = planAllocationCredits({
      excess: [rowOf({ hours: 4 }), rowOf({ hours: 4 })],
      deficit: [],
      hoursPerDay: new Map([['1:2024-01-10', 8]]),
    });
    expect(plan.logs).toHaveLength(1);
    expect(plan.logs[0]!.days).toBe(1);
  });

  test('rules without a positive rate or an allocation type are skipped', () => {
    const plan = planAllocationCredits({
      excess: [
        rowOf({ rule: { leaveCompensationRate: 0, allocationTypeId: 10n } }),
        rowOf({ rule: { leaveCompensationRate: 1, allocationTypeId: null } }),
        rowOf({ hours: 0 }),
        rowOf({ hours: -2 }),
      ],
      deficit: [rowOf({ rule: { leaveCompensationRate: 0, allocationTypeId: 10n } })],
      hoursPerDay: new Map([['1:2024-01-10', 8]]),
    });
    expect(plan).toEqual({ excess: [], deficit: [], logs: [] });
  });

  test('the insertion order of the first row of each key is kept', () => {
    const plan = planAllocationCredits({
      excess: [
        rowOf({ employeeId: 2n }),
        rowOf({ employeeId: 1n }),
        rowOf({ employeeId: 2n, hours: 4 }),
      ],
      deficit: [],
      hoursPerDay: new Map([
        ['1:2024-01-10', 8],
        ['2:2024-01-10', 8],
      ]),
    });
    expect(plan.excess.map((credit) => credit.employeeId)).toEqual([2n, 1n]);
    expect(plan.excess[0]!.days).toBe(1.5);
  });
});

describe('sortAllocationsByExpiration (:181)', () => {
  test('expiring allocations sort by date with open-ended ones last', () => {
    const sorted = sortAllocationsByExpiration([
      { id: 'a', dateTo: '2024-02-01' },
      { id: 'b', dateTo: null },
      { id: 'c', dateTo: '2024-01-01' },
    ]);
    expect(sorted.map((allocation) => allocation.id)).toEqual(['c', 'a', 'b']);
  });

  test('equal dates keep their order', () => {
    const sorted = sortAllocationsByExpiration([
      { id: 'a', dateTo: '2024-01-01' },
      { id: 'b', dateTo: '2024-01-01' },
      { id: 'c', dateTo: null },
      { id: 'd', dateTo: null },
    ]);
    expect(sorted.map((allocation) => allocation.id)).toEqual(['a', 'b', 'c', 'd']);
  });

  test('an empty input stays empty', () => {
    expect(sortAllocationsByExpiration([])).toEqual([]);
  });
});
