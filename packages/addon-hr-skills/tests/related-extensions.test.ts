import { describe, expect, test } from 'bun:test';

import { computeResourceEmployeeSkillIds, selectActiveSkillTypeSkillIds } from '../index';

// Odoo 20 sources:
//   resource_resource.py:9  employee_skill_ids related employee_id.employee_skill_ids
//   hr_employee_public.py:10-14 the public employee fields.
// Odoo case: hr_skills/tests/test_resource.py:8-49
// (test_availability_skills_infos_resource) asserts the resource value equals
// the employee's.

describe('computeResourceEmployeeSkillIds (resource_resource.py:9)', () => {
  test('a resource with one employee sees that employee skills', () => {
    // test_resource.py:46: resource.employee_skill_ids == employee.employee_skill_ids
    expect(computeResourceEmployeeSkillIds([[1n, 2n]])).toEqual([1n, 2n]);
  });

  test('the related chain keeps the first employee only (fields.py:759-762)', () => {
    expect(computeResourceEmployeeSkillIds([[1n, 2n], [3n]])).toEqual([1n, 2n]);
  });

  test('a resource without employee sees no skill', () => {
    expect(computeResourceEmployeeSkillIds([])).toEqual([]);
    expect(computeResourceEmployeeSkillIds([[]])).toEqual([]);
  });

  test('ids are deduplicated like a one2many read', () => {
    expect(computeResourceEmployeeSkillIds([[1n, 1n, 2n]])).toEqual([1n, 2n]);
  });
});

describe('selectActiveSkillTypeSkillIds (hr_employee.py:19-20, hr_employee_public.py:10-11)', () => {
  test('keeps the skills of active skill types, in order', () => {
    expect(
      selectActiveSkillTypeSkillIds([
        { id: 1n, skillTypeActive: true },
        { id: 2n, skillTypeActive: false },
        { id: 3n, skillTypeActive: true },
      ]),
    ).toEqual([1n, 3n]);
  });

  test('no skill rows give no ids', () => {
    expect(selectActiveSkillTypeSkillIds([])).toEqual([]);
  });
});
