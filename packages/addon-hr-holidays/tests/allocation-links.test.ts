import { describe, expect, test } from 'bun:test';
import {
  computeDepartmentId,
  computeManagerId,
  computeWorkEntryTypeId,
  computeWorkEntryTypeOnchange,
} from '@odoo/addon-hr-holidays';

// Odoo 20 source: odoo-old/addons/hr_holidays/models/hr_leave_allocation.py:318-325
// (_compute_department_id, _compute_manager_id).
// Odoo cases: test_accrual_allocations.py:test_department_accrual_allocation
// creates allocations per employee; the department comes from the employee.
describe('allocation employee links', () => {
  test('the department is the employee department', () => {
    expect(computeDepartmentId(4n)).toBe(4n);
    expect(computeDepartmentId(null)).toBeNull();
  });

  test('the manager is the parent employee', () => {
    expect(computeManagerId({ employeeParentId: 7n })).toBe(7n);
    expect(computeManagerId({})).toBeNull();
  });
});

// Odoo 20 source: hr_leave_allocation.py:339-348
// (_compute_work_entry_type_id), :351-354 (_onchange_work_entry_type_id).
describe('allocation time type linkage', () => {
  test('an existing time type is kept', () => {
    expect(
      computeWorkEntryTypeId({
        workEntryTypeId: 3n,
        defaultWorkEntryTypeId: 4n,
        accrualPlanWorkEntryTypeId: 5n,
      }),
    ).toBe(3n);
  });

  test('an empty time type takes the default', () => {
    expect(computeWorkEntryTypeId({ workEntryTypeId: null, defaultWorkEntryTypeId: 4n })).toBe(4n);
  });

  test('an accrual plan forces its time type', () => {
    expect(
      computeWorkEntryTypeId({
        workEntryTypeId: null,
        defaultWorkEntryTypeId: 4n,
        accrualPlanWorkEntryTypeId: 5n,
      }),
    ).toBe(5n);
  });

  test('a time type outside the plan clears the plan', () => {
    expect(
      computeWorkEntryTypeOnchange({
        accrualPlanId: 5n,
        accrualPlanWorkEntryTypeId: 3n,
        workEntryTypeId: 4n,
      }),
    ).toBeNull();
  });

  test('a matching time type keeps the plan', () => {
    expect(
      computeWorkEntryTypeOnchange({
        accrualPlanId: 5n,
        accrualPlanWorkEntryTypeId: 3n,
        workEntryTypeId: 3n,
      }),
    ).toBe(5n);
    expect(computeWorkEntryTypeOnchange({ workEntryTypeId: 3n })).toBeNull();
  });
});
