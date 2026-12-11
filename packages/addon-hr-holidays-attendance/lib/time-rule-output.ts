// Pure part of the hr_holidays_attendance hr.time.rule extension.
// Source: odoo-old/addons/hr_holidays_attendance/models/hr_time_rule.py:9-19
// (pinned 67611077d3ee). The base _apply_attendance_output and the allocation
// writes stay in the caller; the crediting arithmetic itself is the
// addon-hr-holidays port planAllocationCredits.

import { planAllocationCredits } from '@odoo/addon-hr-holidays';
import type { AllocationCreditPlan, AllocationCreditRow } from '@odoo/addon-hr-holidays';

export interface AttendanceOutputAllocationValues {
  /** `excess_alloc` of the base result. */
  readonly excess: Iterable<AllocationCreditRow>;
  /** `deficit_alloc` of the base result. */
  readonly deficit: Iterable<AllocationCreditRow>;
  /** `_get_hours_per_day_batch` results, keyed `${employeeId}:${sourceDate}`. */
  readonly hoursPerDay: ReadonlyMap<string, number>;
}

/**
 * `_apply_attendance_output` (:9-19): after the base applied the outputs, the
 * allocation rows of its result are credited or deducted. The base result is
 * returned unchanged; only its last two members feed this plan.
 */
export function planAttendanceOutputCredits(
  values: AttendanceOutputAllocationValues,
): AllocationCreditPlan {
  return planAllocationCredits({
    excess: values.excess,
    deficit: values.deficit,
    hoursPerDay: values.hoursPerDay,
  });
}
