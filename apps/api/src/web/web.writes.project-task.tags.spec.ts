import { BadRequestException } from '@nestjs/common';
import { describe, expect, test } from 'bun:test';

import {
  callProjectTask as call,
  projectTaskPrisma,
  projectTaskSeed as baseSeed,
} from './web.project-task.spec-support';

describe('project.task tag_ids commands', () => {
  test('CREATE(0) creates a translated project.tags row and links it', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    await call(prisma, 'write', [[1], { tag_ids: [[0, 0, { name: 'Blocked', color: 6 }]] }]);
    expect(state.projectTags.find((row) => row.id === 100n)).toMatchObject({
      name: { en_US: 'Blocked' },
      color: 6,
    });
    expect(state.projectTagsProjectTask.filter((row) => row.projectTaskId === 1n)).toEqual([
      { projectTaskId: 1n, projectTagsId: 1n },
      { projectTaskId: 1n, projectTagsId: 100n },
    ]);
  });

  test('UPDATE(1) writes comodel fields without changing the relation', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    await call(prisma, 'write', [[1], { tag_ids: [[1, 2, { name: 'Feature', color: 8 }]] }]);
    expect(state.projectTags.find((row) => row.id === 2n)).toEqual({
      id: 2n,
      name: { en_US: 'Feature' },
      color: 8,
    });
    expect(state.projectTagsProjectTask.filter((row) => row.projectTaskId === 1n)).toEqual([
      { projectTaskId: 1n, projectTagsId: 1n },
    ]);
  });

  test('DELETE(2) removes join rows and deletes the tag row', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    await call(prisma, 'write', [[1], { tag_ids: [[2, 1, 0]] }]);
    expect(state.projectTags.find((row) => row.id === 1n)).toBeUndefined();
    expect(state.projectTagsProjectTask.filter((row) => row.projectTagsId === 1n)).toEqual([]);
  });

  test('UNLINK(3) removes only the written task join row', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    await call(prisma, 'write', [[1], { tag_ids: [[3, 1, 0]] }]);
    expect(state.projectTags.find((row) => row.id === 1n)).toBeDefined();
    expect(state.projectTagsProjectTask.filter((row) => row.projectTagsId === 1n)).toEqual([
      { projectTaskId: 2n, projectTagsId: 1n },
    ]);
  });

  test('LINK(4), CLEAR(5) and SET(6) mutate only the written task joins', async () => {
    const linked = projectTaskPrisma(baseSeed());
    await call(linked.prisma, 'write', [[1], { tag_ids: [[4, 3, 0]] }]);
    expect(linked.state.projectTagsProjectTask.filter((row) => row.projectTaskId === 1n)).toEqual([
      { projectTaskId: 1n, projectTagsId: 1n },
      { projectTaskId: 1n, projectTagsId: 3n },
    ]);

    const cleared = projectTaskPrisma(baseSeed());
    await call(cleared.prisma, 'write', [[1], { tag_ids: [[5, 0, 0]] }]);
    expect(cleared.state.projectTagsProjectTask.filter((row) => row.projectTaskId === 1n)).toEqual(
      [],
    );
    expect(
      cleared.state.projectTagsProjectTask.filter((row) => row.projectTaskId === 2n),
    ).toHaveLength(2);

    const replaced = projectTaskPrisma(baseSeed());
    await call(replaced.prisma, 'write', [[1], { tag_ids: [[6, 0, [2, 3]]] }]);
    expect(replaced.state.projectTagsProjectTask.filter((row) => row.projectTaskId === 1n)).toEqual(
      [
        { projectTaskId: 1n, projectTagsId: 2n },
        { projectTaskId: 1n, projectTagsId: 3n },
      ],
    );
  });

  test('a mixed command list applies header values and tag commands in order', async () => {
    const { prisma, state } = projectTaskPrisma(baseSeed());
    await call(prisma, 'write', [
      [1],
      {
        name: 'Renamed',
        tag_ids: [
          [5, 0, 0],
          [0, 0, { name: 'New' }],
          [4, 2, 0],
          [1, 2, { color: 9 }],
          [3, 1, 0],
        ],
      },
    ]);
    expect(state.projectTask.find((row) => row.id === 1n)?.name).toBe('Renamed');
    expect(state.projectTags.find((row) => row.id === 100n)?.name).toEqual({ en_US: 'New' });
    expect(state.projectTags.find((row) => row.id === 2n)?.color).toBe(9);
    expect(state.projectTagsProjectTask.filter((row) => row.projectTaskId === 1n)).toEqual([
      { projectTaskId: 1n, projectTagsId: 100n },
      { projectTaskId: 1n, projectTagsId: 2n },
    ]);
  });

  test('validation failures are 400s and never mutate header or tag rows', async () => {
    const badCases: unknown[] = [
      { nope: 1 },
      { display_name: 'Computed' },
      { date_assign: '2026-01-01 00:00:00' },
      { state: 'not_a_state' },
      { date_deadline: '2026-02-30 00:00:00' },
      { priority: 2 },
      { tag_ids: [[7, 0, 0]] },
      { tag_ids: [[0, 0, { missing: 1 }]] },
      { tag_ids: [[0, 0, { name: 42 }]] },
      { tag_ids: [[2, 999, 0]] },
      { tag_ids: [42] },
    ];
    for (const values of badCases) {
      const { prisma, state } = projectTaskPrisma(baseSeed());
      // eslint-disable-next-line no-await-in-loop -- each case needs a fresh transactional fixture
      await expect(
        call(prisma, 'write', [[1], { name: 'Should Roll Back', ...(values as object) }]),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(state.projectTask.find((row) => row.id === 1n)?.name).toBe('First');
      expect(state.projectTags.length).toBe(3);
    }
    const { prisma } = projectTaskPrisma(baseSeed());
    await expect(call(prisma, 'create', [{ priority: '1' }])).rejects.toThrow(
      'project.task.name is required',
    );
  });

  test('an unknown related id is a 400 and rolls back the header write', async () => {
    let tagsCreated = 0;
    const seed = baseSeed();
    seed.onCreateTag = () => tagsCreated++;
    const fixture = projectTaskPrisma(seed);
    await expect(
      call(fixture.prisma, 'write', [
        [1],
        {
          name: 'Rolled Back',
          tag_ids: [
            [0, 0, { name: 'Temp' }],
            [4, 999, 0],
          ],
        },
      ]),
    ).rejects.toThrow('unknown related record id(s) 999');
    expect(tagsCreated).toBe(0);
    expect(fixture.state.projectTask.find((row) => row.id === 1n)?.name).toBe('First');
    expect(fixture.state.projectTags.length).toBe(3);
  });

  test('a mid-command DB failure rolls back the header and earlier tag commands', async () => {
    let tagsCreated = 0;
    let tasksUpdated = 0;
    const seed = baseSeed();
    seed.onUpdateTask = () => tasksUpdated++;
    seed.onCreateTag = () => {
      tagsCreated++;
      if (tagsCreated === 2) throw new Error('simulated DB failure');
    };
    const fixture = projectTaskPrisma(seed);
    await expect(
      call(fixture.prisma, 'write', [
        [1],
        {
          name: 'Rolled Back',
          tag_ids: [
            [5, 0, 0],
            [0, 0, { name: 'Temp' }],
            [0, 0, { name: 'Boom' }],
          ],
        },
      ]),
    ).rejects.toThrow('simulated DB failure');
    expect(tasksUpdated).toBe(1);
    expect(tagsCreated).toBe(2);
    expect(fixture.state.projectTask.find((row) => row.id === 1n)?.name).toBe('First');
    expect(fixture.state.projectTags.length).toBe(3);
    expect(fixture.state.projectTagsProjectTask.filter((row) => row.projectTaskId === 1n)).toEqual([
      { projectTaskId: 1n, projectTagsId: 1n },
    ]);
  });
});
