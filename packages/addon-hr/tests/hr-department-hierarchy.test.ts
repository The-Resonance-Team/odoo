import { describe, expect, test } from 'bun:test';

import { computeTotalEmployee, getChildrenDepartmentIds, getDepartmentHierarchy } from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_department.py.
// _compute_total_employee: :93-97, get_children_department_ids: :209-214,
// get_department_hierarchy: :226-257.

describe('computeTotalEmployee (_compute_total_employee, :93-97)', () => {
  // Odoo case: hr/tests/test_hr_department.py:18-27
  // (test_dapartment_total_employee_count).
  const employees = [
    { departmentId: 1n, companyId: 10n },
    { departmentId: 1n, companyId: 10n },
    { departmentId: 1n, companyId: 20n },
    { departmentId: 2n, companyId: 10n },
  ];

  test('counts only employees in the selected companies', () => {
    // :94 filters company_id in self.env.companies.ids; company A has two.
    const counts = computeTotalEmployee([1n], employees, [10n]);
    expect(counts.get(1n)).toBe(2);
  });

  test('counts every employee when all companies are selected', () => {
    const counts = computeTotalEmployee([1n], employees, [10n, 20n]);
    expect(counts.get(1n)).toBe(3);
  });

  test('a department without employees counts zero', () => {
    // :97: result.get(department.id, 0).
    const counts = computeTotalEmployee([3n], employees, [10n, 20n]);
    expect(counts.get(3n)).toBe(0);
  });

  test('employees of another department are not counted', () => {
    const counts = computeTotalEmployee([2n], employees, [10n, 20n]);
    expect(counts.get(2n)).toBe(1);
  });

  test('no selected company counts nobody', () => {
    const counts = computeTotalEmployee([1n, 2n], employees, []);
    expect(counts.get(1n)).toBe(0);
    expect(counts.get(2n)).toBe(0);
  });
});

describe('getChildrenDepartmentIds (get_children_department_ids, :209-214)', () => {
  // :214 searches [('id', 'child_of', self.ids)].
  const departments = [
    { id: 2n, parentId: 1n },
    { id: 3n, parentId: 1n },
    { id: 4n, parentId: 2n },
    { id: 5n, parentId: null },
  ];

  test('returns the department and all descendants', () => {
    expect(getChildrenDepartmentIds([1n], departments)).toEqual([1n, 2n, 4n, 3n]);
  });

  test('a leaf returns itself', () => {
    expect(getChildrenDepartmentIds([4n], departments)).toEqual([4n]);
  });

  test('a subtree skips the other branches', () => {
    expect(getChildrenDepartmentIds([2n], departments)).toEqual([2n, 4n]);
  });

  test('several roots are each expanded once', () => {
    expect(getChildrenDepartmentIds([1n, 5n], departments)).toEqual([1n, 2n, 4n, 3n, 5n]);
  });

  test('a recursive parent chain terminates', () => {
    // Odoo forbids the cycle at write time (_parent_store_update); a read
    // through a corrupted chain must not hang.
    const cyclic = [
      { id: 1n, parentId: 2n },
      { id: 2n, parentId: 1n },
    ];
    expect(getChildrenDepartmentIds([1n], cyclic)).toEqual([1n, 2n]);
  });
});

describe('getDepartmentHierarchy (get_department_hierarchy, :226-257)', () => {
  const parent = { id: 1n, name: 'Sales', employees: 5 };
  const self = { id: 2n, name: 'Europe', employees: 3 };
  const children = [
    { id: 3n, name: 'France', employees: 2 },
    { id: 4n, name: 'Spain', employees: 1 },
  ];

  test('builds the parent, self and direct children nodes', () => {
    // :237-255: each node is {'id', 'name', 'employees'}.
    expect(getDepartmentHierarchy({ department: self, parent, children })).toEqual({
      parent,
      self,
      children,
    });
  });

  test('a root department has parent false', () => {
    // :242: parent is False without a parent.
    expect(getDepartmentHierarchy({ department: self, children })).toEqual({
      parent: false,
      self,
      children,
    });
  });

  test('an empty department has no hierarchy', () => {
    // :234-235 returns {}; the port is null.
    expect(getDepartmentHierarchy({ department: null })).toBeNull();
  });
});
