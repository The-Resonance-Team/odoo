import { describe, expect, test } from 'bun:test';

import {
  HR_EMPLOYEE_SKILL_MODEL,
  PROJECT_TASK_USER_SKILL_FIELD,
  REPORT_PROJECT_TASK_USER_SKILL_FIELD,
  RES_USERS_EMPLOYEE_SKILL_FIELD,
  SKILL_FIELD_EXTENSIONS,
  relatedSkillPath,
} from '../index';

// Odoo 20 sources:
//   project_task.py:9             user_skill_ids related user_ids.employee_skill_ids
//   res_users.py:7                employee_skill_ids related employee_id.employee_skill_ids
//   report_project_task_user.py:9 user_skill_ids with string='Skills'

describe('skill field descriptors', () => {
  test('project.task.user_skill_ids (project_task.py:9)', () => {
    expect(PROJECT_TASK_USER_SKILL_FIELD).toEqual({
      model: 'project.task',
      name: 'user_skill_ids',
      type: 'one2many',
      comodel: 'hr.employee.skill',
      related: 'user_ids.employee_skill_ids',
    });
  });

  test('res.users.employee_skill_ids (res_users.py:7)', () => {
    expect(RES_USERS_EMPLOYEE_SKILL_FIELD).toEqual({
      model: 'res.users',
      name: 'employee_skill_ids',
      type: 'one2many',
      comodel: 'hr.employee.skill',
      related: 'employee_id.employee_skill_ids',
    });
  });

  test('report.project.task.user.user_skill_ids (report_project_task_user.py:9)', () => {
    expect(REPORT_PROJECT_TASK_USER_SKILL_FIELD).toEqual({
      model: 'report.project.task.user',
      name: 'user_skill_ids',
      type: 'one2many',
      comodel: 'hr.employee.skill',
      related: 'user_ids.employee_skill_ids',
      string: 'Skills',
    });
  });

  test('every field links to hr.employee.skill', () => {
    expect(HR_EMPLOYEE_SKILL_MODEL).toBe('hr.employee.skill');
    for (const field of SKILL_FIELD_EXTENSIONS) {
      expect(field.comodel).toBe(HR_EMPLOYEE_SKILL_MODEL);
      expect(field.type).toBe('one2many');
    }
  });

  test('the extension list is the three source fields in source order', () => {
    expect(SKILL_FIELD_EXTENSIONS).toEqual([
      PROJECT_TASK_USER_SKILL_FIELD,
      RES_USERS_EMPLOYEE_SKILL_FIELD,
      REPORT_PROJECT_TASK_USER_SKILL_FIELD,
    ]);
  });
});

describe('relatedSkillPath', () => {
  test('splits the task path on dots', () => {
    expect(relatedSkillPath(PROJECT_TASK_USER_SKILL_FIELD)).toEqual([
      'user_ids',
      'employee_skill_ids',
    ]);
  });

  test('splits the user path on dots', () => {
    expect(relatedSkillPath(RES_USERS_EMPLOYEE_SKILL_FIELD)).toEqual([
      'employee_id',
      'employee_skill_ids',
    ]);
  });

  test('a single segment path stays one segment', () => {
    expect(
      relatedSkillPath({
        model: 'project.task',
        name: 'user_skill_ids',
        type: 'one2many',
        comodel: 'hr.employee.skill',
        related: 'user_ids',
      }),
    ).toEqual(['user_ids']);
  });
});
