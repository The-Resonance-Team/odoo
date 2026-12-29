import { describe, expect, test } from 'bun:test';

import { buildContactTaskDomain, computeContactDataExtension, type SearchableTask } from '../index';

// Odoo 20 source: odoo-old/addons/project_mail_plugin/controllers/mail_plugin.py
//   _get_contact_data :101-127.

function task(overrides: Partial<SearchableTask> = {}): SearchableTask {
  return {
    id: 1n,
    name: 'Task',
    projectId: 10n,
    projectName: 'Project',
    partnerId: 5n,
    state: '01_in_progress',
    ...overrides,
  };
}

describe('buildContactTaskDomain (:121-124)', () => {
  test('the partner open task domain', () => {
    expect(buildContactTaskDomain(5n)).toEqual([
      ['state', 'not in', ['1_done', '1_canceled']],
      ['partner_id', '=', 5n],
    ]);
  });
});

describe('computeContactDataExtension (:112-127)', () => {
  test('without task create access the contact values are unchanged', () => {
    expect(
      computeContactDataExtension({
        canCreateTask: false,
        partnerId: 1n,
        canCreateProject: true,
        partnerTasks: [task()],
        accessibleProjectIds: [10n],
      }),
    ).toEqual({});
  });

  test('no partner gets empty tasks and the project create flag', () => {
    expect(
      computeContactDataExtension({
        canCreateTask: true,
        partnerId: null,
        canCreateProject: true,
      }),
    ).toEqual({ tasks: [], task_count: 0, can_create_project: true });
  });

  test('partner 0 is no partner, like Odoo False', () => {
    expect(
      computeContactDataExtension({
        canCreateTask: true,
        partnerId: 0n,
        canCreateProject: false,
      }),
    ).toEqual({ tasks: [], task_count: 0, can_create_project: false });
  });

  test('a partner gets its accessible tasks and the count of every match', () => {
    const result = computeContactDataExtension({
      canCreateTask: true,
      partnerId: 5n,
      canCreateProject: false,
      partnerTasks: [task({ id: 1n, projectId: 10n }), task({ id: 2n, projectId: 20n })],
      accessibleProjectIds: [10n],
    });
    expect(result.tasks).toEqual([
      { id: 1n, name: 'Task', project_name: 'Project', partner_id: 5n },
    ]);
    expect(result.task_count).toBe(2);
    expect(result.can_create_project).toBe(false);
  });

  test('a partner without tasks gets an empty list and a zero count', () => {
    expect(
      computeContactDataExtension({
        canCreateTask: true,
        partnerId: 5n,
        canCreateProject: true,
        partnerTasks: [],
        accessibleProjectIds: [],
      }),
    ).toEqual({ tasks: [], task_count: 0, can_create_project: true });
  });
});
