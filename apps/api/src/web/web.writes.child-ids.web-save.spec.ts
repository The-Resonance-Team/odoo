import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  childRow,
  partnerRow,
  seedCategories,
  sessionUser,
  writePrisma,
} from './web.x2many.spec-support';

describe('res.partner.child_ids one2many web_save', () => {
  test('web_save creates and projects child_ids from the same transaction', async () => {
    const { prisma } = writePrisma({ partner: [childRow(11n, null)] });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'web_save',
          args: [
            [],
            {
              name: 'Acme',
              child_ids: [
                [4, 11, 0],
                [0, 0, { name: 'Bob' }],
              ],
            },
          ],
          kwargs: { specification: { name: {}, child_ids: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 100, name: 'Acme', child_ids: [11, 101] }]);
  });

  test('web_save writes child_ids commands and projects the updated list', async () => {
    const { prisma } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, 5n), childRow(12n, 5n), childRow(13n, null)],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'web_save',
          args: [
            [5],
            {
              child_ids: [
                [3, 11, 0],
                [6, 0, [12, 13]],
              ],
            },
          ],
          kwargs: { specification: { child_ids: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 5, child_ids: [12, 13] }]);
  });

  test('commands for child_ids and category_id can be combined in one write', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, null)],
      partnerCategory: seedCategories(),
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method: 'write',
        args: [
          [5],
          {
            child_ids: [[4, 11, 0]],
            category_id: [[4, 1, 0]],
          },
        ],
      },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBe(5n);
    expect(state.partnerCategoryMember).toEqual([{ partnerId: 5n, categoryId: 1n }]);
  });
});
