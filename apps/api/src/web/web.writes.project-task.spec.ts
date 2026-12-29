import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  callProjectTask as call,
  projectTaskPrisma,
  projectTaskSeed as baseSeed,
  sessionUser,
} from './web.project-task.spec-support';

describe('project.task writes', () => {
  test('create maps header fields and derives stage, company and state from stored rows', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    const id = await call(prisma, 'create', [
      {
        name: 'Build API',
        description: '<p>Details</p>',
        priority: '2',
        project_id: [4, 'App'],
        date_deadline: '2026-12-31 12:00:00',
        allocated_hours: 3.5,
        color: 4,
        sequence: 5,
        tag_ids: [[6, 0, [1, 2]]],
      },
    ]);
    expect(id).toBe(100);
    const created = state.projectTask.find((row) => row.id === 100n);
    expect(created).toMatchObject({
      name: 'Build API',
      description: '<p>Details</p>',
      active: true,
      priority: '2',
      sequence: 5,
      state: '01_in_progress',
      stageId: 10n,
      companyId: 9n,
      projectId: 4n,
      dateDeadline: new Date('2026-12-31T12:00:00.000Z'),
      allocatedHours: 3.5,
      color: 4,
    });
    expect(state.projectTagsProjectTask.filter((row) => row.projectTaskId === 100n)).toEqual([
      { projectTaskId: 100n, projectTagsId: 1n },
      { projectTaskId: 100n, projectTagsId: 2n },
    ]);
  });

  test('a folded stage derives state 1_done unless state is explicit', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    const created = await call(prisma, 'create', [
      { name: 'Done task', project_id: 4, stage_id: 20 },
    ]);
    expect(state.projectTask.find((row) => row.id === BigInt(created as number))?.state).toBe(
      '1_done',
    );
    await call(prisma, 'write', [[2], { stage_id: 20 }]);
    expect(state.projectTask.find((row) => row.id === 2n)?.state).toBe('1_done');
    await call(prisma, 'write', [[2], { stage_id: 10, state: '03_approved' }]);
    expect(state.projectTask.find((row) => row.id === 2n)?.state).toBe('03_approved');
  });

  test('web_save creates and writes, projecting tag_ids from the same transaction', async () => {
    const { prisma } = projectTaskPrisma(baseSeed());
    const spec = { name: {}, tag_ids: {}, state: {} };
    expect(
      await call(prisma, 'web_save', [[], { name: 'New', tag_ids: [[6, 0, [1, 3]]] }], {
        specification: spec,
      }),
    ).toEqual([{ id: 100, name: 'New', tag_ids: [1, 3], state: '01_in_progress' }]);
    expect(
      await call(
        prisma,
        'web_save',
        [
          [1],
          {
            tag_ids: [
              [5, 0, 0],
              [0, 0, { name: 'Fresh' }],
            ],
          },
        ],
        { specification: spec },
      ),
    ).toEqual([{ id: 1, name: 'First', tag_ids: [101], state: '01_in_progress' }]);
  });

  test('copy, unlink, web_unlink, name_create and default_get follow the generic engine', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    expect(
      await call(prisma, 'default_get', [
        ['name', 'active', 'priority', 'sequence', 'state', 'tag_ids'],
      ]),
    ).toEqual({
      name: false,
      active: true,
      priority: '0',
      sequence: 10,
      state: '01_in_progress',
      tag_ids: [],
    });
    expect(await call(prisma, 'name_create', ['Quick'])).toEqual([100, 'Quick']);
    expect(await call(prisma, 'copy', [[1]])).toBe(101);
    expect(state.projectTask.find((row) => row.id === 101n)?.name).toBe('First');
    expect(await call(prisma, 'web_unlink', [[2]])).toBe(true);
    expect(state.projectTask.find((row) => row.id === 2n)).toBeUndefined();
    expect(await call(prisma, 'unlink', [[101]])).toBe(true);
    expect(state.projectTask.find((row) => row.id === 101n)).toBeUndefined();
  });

  test('session policy refuses anonymous and public callers', async () => {
    const { prisma } = projectTaskPrisma(baseSeed());
    await expect(
      callModel(prisma, { model: 'project.task', method: 'create', args: [{ name: 'X' }] }),
    ).rejects.toThrow('write access requires an authenticated session');
    const publicPrisma = projectTaskPrisma({
      ...baseSeed(),
      externalIdentifier: [{ name: 'group_public', recordId: 42n }],
      userRole: [{ roleId: 42n }],
    });
    await expect(
      call(publicPrisma.prisma, 'create', [{ name: 'X' }], {}, sessionUser),
    ).rejects.toThrow('the public user cannot write records');
  });
});
