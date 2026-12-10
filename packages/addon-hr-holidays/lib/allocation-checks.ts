// Pure ports of Odoo 20 hr.leave.allocation constraint decisions.
// Recordsets, _read_group and the context stay in the caller: the aggregate of
// the other overlapping negative allocations is an input.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py
//   _check_accrual_plan_id          :170-172
//   _check_accrual_plan_work_entry_type :175-177
//   _check_negative_allocation     :367-404

/** _check_accrual_plan_id: an accrual plan must carry a time type. */
export function checkAccrualPlanId(values: {
  readonly hasAccrualPlan: boolean;
  readonly accrualPlanWorkEntryTypeId?: bigint | null;
}): string | null {
  if (values.hasAccrualPlan && !values.accrualPlanWorkEntryTypeId) {
    return 'The selected accrual plan has no time type set. Please set a time type on the accrual plan.';
  }
  return null;
}

/** _check_accrual_plan_work_entry_type: the allocation and its plan share the time type. */
export function checkAccrualPlanWorkEntryType(values: {
  readonly hasAccrualPlan: boolean;
  readonly accrualPlanWorkEntryTypeId?: bigint | null;
  readonly workEntryTypeId?: bigint | null;
}): string | null {
  if (values.hasAccrualPlan && values.accrualPlanWorkEntryTypeId !== values.workEntryTypeId) {
    return 'Selected Time Type must be the same one set on accrual plan';
  }
  return null;
}

export interface NegativeAllocationValues {
  readonly numberOfDays: number;
  readonly numberOfHours: number;
  readonly typeRequestUnit: 'hour' | 'half_day' | 'day';
  readonly allowsNegative: boolean;
  readonly maxAllowedNegative: number;
  /**
   * Sum of number_of_days (or number_of_hours in an hour allocation) of the
   * other overlapping negative allocations in confirm/validate/validate1.
   */
  readonly aggregateNegativeTotal: number;
}

/**
 * _check_negative_allocation: only types allowing a negative balance accept
 * negative allocations, and their overlapping total stays within the type's
 * negative cap. The time_rule_deduction context skip is the caller's.
 */
export function checkNegativeAllocation(values: NegativeAllocationValues): string | null {
  if (values.numberOfDays >= 0) return null;
  if (!values.allowsNegative) {
    return 'Negative allocations are not allowed for this time type.';
  }
  const isHourAllocation = values.typeRequestUnit === 'hour';
  const currentAmount = isHourAllocation ? values.numberOfHours : values.numberOfDays;
  const totalNegative = -(currentAmount + values.aggregateNegativeTotal);
  if (totalNegative > values.maxAllowedNegative) {
    const unit = isHourAllocation ? 'hours' : 'days';
    return `The total negative allocation within this validity period cannot exceed ${values.maxAllowedNegative} ${unit}.`;
  }
  return null;
}
