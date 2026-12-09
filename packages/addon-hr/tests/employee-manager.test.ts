import { describe, expect, test } from 'bun:test';

import {
  computeChildCount,
  computeCoach,
  computeIsSubordinate,
  computeSubordinates,
  getSubordinates,
} from '../index';

// Odoo 20 source: odoo-old/addons/hr/models/hr_employee.py:763-816 and
// :1237-1245. Odoo cases: odoo-old/addons/hr/tests/test_hr_org_chart.py
// (test_indirect_subordinates, test_is_subordinate).

// test_hr_org_chart: Georges (1) manages Paul (2), Paul manages Pierre (3).
const hierarchy = new Map<bigint, bigint[]>([
  [1n, [2n]],
  [2n, [3n]],
]);

describe('getSubordinates (_get_subordinates, :789-810)', () => {
  test('returns direct and indirect subordinates', () => {
    expect(getSubordinates({ employeeIds: [1n], childIdsByParentId: hierarchy })).toEqual([2n, 3n]);
  });

  test('a leaf has no subordinate', () => {
    expect(getSubordinates({ employeeIds: [3n], childIdsByParentId: hierarchy })).toEqual([]);
  });

  test('the starting employee is never returned, even as its own parent', () => {
    const selfParent = new Map<bigint, bigint[]>([[1n, [1n]]]);
    expect(getSubordinates({ employeeIds: [1n], childIdsByParentId: selfParent })).toEqual([]);
  });

  test('a cycle in the hierarchy terminates', () => {
    const cycle = new Map<bigint, bigint[]>([
      [1n, [2n]],
      [2n, [3n]],
      [3n, [2n]],
    ]);
    expect(getSubordinates({ employeeIds: [1n], childIdsByParentId: cycle })).toEqual([2n, 3n]);
  });

  test('several starting employees are followed together', () => {
    const shared = new Map<bigint, bigint[]>([
      [1n, [2n, 3n]],
      [2n, [3n]],
    ]);
    expect(getSubordinates({ employeeIds: [1n], childIdsByParentId: shared })).toEqual([2n, 3n]);
    expect(getSubordinates({ employeeIds: [1n, 2n], childIdsByParentId: shared })).toEqual([3n]);
  });
});

describe('computeSubordinates (_compute_subordinates, :812-816)', () => {
  test('sets the subordinate ids and counts them all', () => {
    expect(computeSubordinates({ employeeId: 1n, childIdsByParentId: hierarchy })).toEqual({
      subordinateIds: [2n, 3n],
      childAllCount: 2,
    });
  });
});

describe('computeIsSubordinate (_compute_is_subordinate, :775-781)', () => {
  test('checks membership in the current user subordinates', () => {
    // test_is_subordinate: the user employee is Georges.
    const userSubordinateIds = getSubordinates({
      employeeIds: [1n],
      childIdsByParentId: hierarchy,
    });
    expect(computeIsSubordinate({ employeeId: 2n, userSubordinateIds })).toBe(true);
    expect(computeIsSubordinate({ employeeId: 3n, userSubordinateIds })).toBe(true);
    expect(computeIsSubordinate({ employeeId: 1n, userSubordinateIds })).toBe(false);
    expect(computeIsSubordinate({ employeeId: 2n, userSubordinateIds: [] })).toBe(false);
  });
});

describe('computeCoach (_compute_coach, :1237-1245)', () => {
  test('a manager becomes the coach when there is none', () => {
    expect(computeCoach({ parentId: 2n, originParentId: null, coachId: null })).toBe(2n);
  });

  test('a manager replaces the coach that was the previous manager', () => {
    expect(computeCoach({ parentId: 3n, originParentId: 2n, coachId: 2n })).toBe(3n);
  });

  test('a custom coach is kept', () => {
    expect(computeCoach({ parentId: 3n, originParentId: 2n, coachId: 9n })).toBe(9n);
    expect(computeCoach({ parentId: null, originParentId: 2n, coachId: 9n })).toBe(9n);
  });

  test('an empty coach is cleared without a manager', () => {
    expect(computeCoach({ parentId: null, originParentId: null, coachId: null })).toBeNull();
  });
});

describe('computeChildCount (_compute_child_count, :763-772)', () => {
  const childCountByParentId = new Map<bigint, number>([[1n, 2]]);

  test('counts the children of the origin record', () => {
    expect(computeChildCount({ employeeId: 1n, originId: 1n, childCountByParentId })).toBe(2);
  });

  test('a new record has no origin and counts zero', () => {
    expect(computeChildCount({ employeeId: 1n, originId: null, childCountByParentId })).toBe(0);
  });

  test('an employee absent from the read group counts zero', () => {
    expect(computeChildCount({ employeeId: 9n, originId: 9n, childCountByParentId })).toBe(0);
  });
});
