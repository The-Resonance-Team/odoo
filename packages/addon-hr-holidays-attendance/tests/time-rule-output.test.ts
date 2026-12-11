import { describe, expect, test } from 'bun:test';

import { planAttendanceOutputCredits } from '../index';
import type { AllocationCreditRow } from '../index';

// Odoo 20 source: odoo-old/addons/hr_holidays_attendance/models/hr_time_rule.py:9-19.
// Odoo cases: tests/test_time_rule_pipeline.py test_leave_compensation_allocation_on_excess
// (6h * 50% / 8h = 0.375 days) and test_apply_attendance_output_returns_result.

function row(overrides: Partial<AllocationCreditRow> = {}): AllocationCreditRow {
  return {
    employeeId: 1n,
    rule: { leaveCompensationRate: 1, allocationTypeId: 10n },
    hours: 4,
    source: { model: 'hr.attendance', id: 100n, date: '2024-01-02' },
    ...overrides,
  };
}

describe('planAttendanceOutputCredits (_apply_attendance_output, :9-19)', () => {
  test('excess hours become allocation days at the compensation rate', () => {
    const plan = planAttendanceOutputCredits({
      excess: [row({ hours: 6, rule: { leaveCompensationRate: 0.5, allocationTypeId: 10n } })],
      deficit: [],
      hoursPerDay: new Map(),
    });
    expect(plan.excess).toEqual([
      { employeeId: 1n, allocationTypeId: 10n, days: 0.375, earliestSourceDate: '2024-01-02' },
    ]);
    expect(plan.logs).toEqual([
      {
        sourceModel: 'hr.attendance',
        sourceId: 100n,
        employeeId: 1n,
        allocationTypeId: 10n,
        days: 0.375,
      },
    ]);
  });

  test('a missing hours-per-day falls back on 8', () => {
    const plan = planAttendanceOutputCredits({
      excess: [row({ hours: 4 })],
      deficit: [],
      hoursPerDay: new Map(),
    });
    expect(plan.excess[0]?.days).toBe(0.5);
  });

  test('the hours-per-day batch is keyed by employee and source date', () => {
    const plan = planAttendanceOutputCredits({
      excess: [row({ hours: 4 })],
      deficit: [],
      hoursPerDay: new Map([['1:2024-01-02', 4]]),
    });
    expect(plan.excess[0]?.days).toBe(1);
  });

  test('deficits are deducted in the logs and aggregated per employee and type', () => {
    const plan = planAttendanceOutputCredits({
      excess: [
        row({ hours: 2 }),
        row({ hours: 4, source: { model: 'hr.attendance', id: 101n, date: '2024-01-03' } }),
      ],
      deficit: [row({ hours: 2 })],
      hoursPerDay: new Map(),
    });
    expect(plan.excess).toEqual([
      { employeeId: 1n, allocationTypeId: 10n, days: 0.75, earliestSourceDate: '2024-01-02' },
    ]);
    expect(plan.deficit[0]?.days).toBe(0.25);
    // Source 100 nets to zero and is dropped; source 101 keeps its 0.5 day.
    expect(plan.logs).toEqual([
      {
        sourceModel: 'hr.attendance',
        sourceId: 101n,
        employeeId: 1n,
        allocationTypeId: 10n,
        days: 0.5,
      },
    ]);
  });

  test('rules without a rate or an allocation type credit nothing', () => {
    expect(
      planAttendanceOutputCredits({
        excess: [
          row({ rule: { leaveCompensationRate: 0, allocationTypeId: 10n } }),
          row({ rule: { leaveCompensationRate: 1, allocationTypeId: null } }),
        ],
        deficit: [],
        hoursPerDay: new Map(),
      }),
    ).toEqual({ excess: [], deficit: [], logs: [] });
  });
});
