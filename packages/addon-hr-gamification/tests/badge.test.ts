import { describe, expect, test } from 'bun:test';
import {
  buildGrantedEmployeesAction,
  collectOwnerEmployeeIds,
  computeGrantedEmployeesCount,
} from '@odoo/addon-hr-gamification';

// Odoo 20 source: odoo-old/addons/hr_gamification/models/gamification.py
// (pinned 67611077d3ee), the gamification.badge extensions.

describe('_compute_granted_employees_count (:64-73)', () => {
  test('each badge gets its read group count', () => {
    expect(computeGrantedEmployeesCount([1, 2], { 1: 3, 2: 4 })).toEqual([3, 4]);
  });

  test('a badge missing from the read group gets zero', () => {
    expect(computeGrantedEmployeesCount([1, 2], { 1: 5 })).toEqual([5, 0]);
  });

  test('a new badge without origin gets zero', () => {
    expect(computeGrantedEmployeesCount([null], { 1: 5 })).toEqual([0]);
  });

  test('the count mapping is not mutated', () => {
    const counts = { 1: 3 };
    computeGrantedEmployeesCount([1], counts);
    expect(counts).toEqual({ 1: 3 });
  });
});

describe('get_granted_employees (:75-83)', () => {
  test('owner employees are deduplicated in first occurrence order', () => {
    expect(collectOwnerEmployeeIds([5, null, 3, 5, 3, 8])).toEqual([5, 3, 8]);
  });

  test('no owner employees gives an empty list', () => {
    expect(collectOwnerEmployeeIds([])).toEqual([]);
    expect(collectOwnerEmployeeIds([null])).toEqual([]);
  });

  test('the action targets public employees with the id domain', () => {
    expect(buildGrantedEmployeesAction([5, 3])).toEqual({
      type: 'ir.actions.act_window',
      name: 'Granted Employees',
      view_mode: 'kanban,list,form',
      res_model: 'hr.employee.public',
      domain: [['id', 'in', [5, 3]]],
    });
  });
});
