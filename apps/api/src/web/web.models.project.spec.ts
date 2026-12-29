import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const projectRow = (overrides: Record<string, unknown> = {}) => ({
  id: 1n,
  name: { en_US: 'Website Redesign' },
  active: true,
  sequence: 10,
  labelTasks: { en_US: 'Tasks' },
  description: '<p>Plan</p>',
  partner: { id: 5n, name: 'Alice' },
  company: { id: 2n, name: 'Acme' },
  user: { id: 3n, login: 'bob', partner: { name: 'Bob' } },
  stage: { id: 4n, name: { en_US: 'In Progress' } },
  color: 3,
  privacyVisibility: 'portal',
  dateStart: new Date('2026-01-02T00:00:00Z'),
  date: new Date('2026-02-28T00:00:00Z'),
  allowMilestones: true,
  allowTaskDependencies: false,
  allowRecurringTasks: false,
  isTemplate: false,
  ...overrides,
});

const taskRow = (overrides: Record<string, unknown> = {}) => ({
  id: 10n,
  name: 'Ship login',
  active: true,
  sequence: 1,
  priority: '2',
  description: '<p>Do it</p>',
  project: { id: 1n, name: { en_US: 'Website Redesign' } },
  partner: { id: 5n, name: 'Alice' },
  company: { id: 2n, name: 'Acme' },
  stage: { id: 7n, name: { en_US: 'Doing' } },
  milestone: { id: 8n, name: 'MVP' },
  parent: null,
  projectTaskStagePersonals: [{ userId: 3n }, { userId: 4n }],
  projectTagsProjectTasks: [{ projectTagsId: 11n }],
  state: '01_in_progress',
  dateDeadline: new Date('2026-03-01T09:30:00Z'),
  dateAssign: new Date('2026-02-20T08:00:00Z'),
  dateLastStageUpdate: new Date('2026-02-21T08:00:00Z'),
  createdAt: new Date('2026-02-19T07:00:00Z'),
  updatedAt: new Date('2026-02-21T08:00:00Z'),
  color: 0,
  isTemplate: false,
  ...overrides,
});

describe('project.project adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ projectProject: { findMany: async () => [projectRow()] } });
    expect(
      await callModel(prisma, {
        model: 'project.project',
        method: 'read',
        args: [
          [1],
          ['name', 'display_name', 'partner_id', 'company_id', 'user_id', 'date_start', 'active'],
        ],
      }),
    ).toEqual([
      {
        id: 1,
        name: 'Website Redesign',
        display_name: 'Website Redesign',
        partner_id: [5, 'Alice'],
        company_id: [2, 'Acme'],
        user_id: [3, 'Bob'],
        date_start: '2026-01-02',
        active: true,
      },
    ]);
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      projectProject: {
        findMany: async () => [
          projectRow({ id: 1n, name: { en_US: 'Alpha' } }),
          projectRow({ id: 2n, name: { en_US: 'Beta' }, partner: null }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'project.project',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['name', '=', 'Beta']], fields: ['name', 'partner_id'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 2, name: 'Beta', partner_id: false }]);
  });

  test('write is not served for read-only project.project', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'project.project',
        method: 'write',
        args: [[1], { name: 'X' }],
      }),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});

describe('project.task adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ projectTask: { findMany: async () => [taskRow()] } });
    expect(
      await callModel(prisma, {
        model: 'project.task',
        method: 'read',
        args: [
          [10],
          [
            'name',
            'display_name',
            'project_id',
            'stage_id',
            'user_ids',
            'tag_ids',
            'date_deadline',
            'state',
            'priority',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 10,
        name: 'Ship login',
        display_name: 'Ship login',
        project_id: [1, 'Website Redesign'],
        stage_id: [7, 'Doing'],
        user_ids: [3, 4],
        tag_ids: [11],
        date_deadline: '2026-03-01 09:30:00',
        state: '01_in_progress',
        priority: '2',
      },
    ]);
  });

  test('search_read filters by project_id and projects fields', async () => {
    const prisma = prismaWith({
      projectTask: {
        findMany: async () => [
          taskRow({ id: 10n, name: 'A', project: { id: 1n, name: { en_US: 'P1' } } }),
          taskRow({ id: 11n, name: 'B', project: { id: 2n, name: { en_US: 'P2' } } }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'project.task',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['project_id', '=', 2]], fields: ['name'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 11, name: 'B' }]);
  });

  test('fields_get describes tag_ids and the Odoo 20 state selection', async () => {
    const fields = (await callModel(prismaWith({}), {
      model: 'project.task',
      method: 'fields_get',
      args: [['tag_ids', 'state', 'allocated_hours']],
    })) as Record<string, Record<string, unknown>>;
    expect(fields.tag_ids).toMatchObject({
      type: 'many2many',
      string: 'Tags',
      relation: 'project.tags',
    });
    expect(fields.state.selection).toContainEqual(['1_done', 'Done']);
    expect(fields.allocated_hours).toMatchObject({ type: 'float', string: 'Allocated Time' });
  });
});
