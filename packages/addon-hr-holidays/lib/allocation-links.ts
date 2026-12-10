// Pure ports of Odoo 20 hr.leave.allocation employee/company/department
// propagation and time type linkage.
// Source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py
//   _compute_department_id          :318-320
//   _compute_manager_id             :323-325
//   _compute_work_entry_type_id     :339-348
//   _onchange_work_entry_type_id    :351-354

// _compute_department_id is ported in lib/company-department.ts and not repeated here.

/** _compute_manager_id: the manager is the employee's parent employee. */
export function computeManagerId(values: {
  readonly employeeParentId?: bigint | null;
}): bigint | null {
  return values.employeeParentId ?? null;
}

/**
 * _compute_work_entry_type_id: an empty time type takes the default, then an
 * accrual plan forces its own time type.
 */
export function computeWorkEntryTypeId(values: {
  readonly workEntryTypeId?: bigint | null;
  readonly defaultWorkEntryTypeId: bigint | null;
  readonly accrualPlanWorkEntryTypeId?: bigint | null;
}): bigint | null {
  if (values.workEntryTypeId) return values.workEntryTypeId;
  let workEntryTypeId = values.defaultWorkEntryTypeId;
  if (values.accrualPlanWorkEntryTypeId && workEntryTypeId !== values.accrualPlanWorkEntryTypeId) {
    workEntryTypeId = values.accrualPlanWorkEntryTypeId;
  }
  return workEntryTypeId;
}

/** _onchange_work_entry_type_id: a time type outside the plan clears the plan. */
export function computeWorkEntryTypeOnchange(values: {
  readonly accrualPlanId?: bigint | null;
  readonly accrualPlanWorkEntryTypeId?: bigint | null;
  readonly workEntryTypeId?: bigint | null;
}): bigint | null {
  if (values.accrualPlanId && values.workEntryTypeId !== values.accrualPlanWorkEntryTypeId) {
    return null;
  }
  return values.accrualPlanId ?? null;
}
