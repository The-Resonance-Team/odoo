import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { partnerRow, seedCategories, sessionUser, writePrisma } from './web.x2many.spec-support';

describe('res.partner.category_id many2many writes', () => {
  test('create applies CREATE(0) and SET(6) in the parent transaction', async () => {
    const { prisma, state } = writePrisma({ partnerCategory: seedCategories() });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'create',
          args: [
            {
              name: 'Alice',
              category_id: [
                [0, 0, { name: 'New Tag' }],
                [6, 0, [1, 2]],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.partnerCategory).toContainEqual({
      id: 101n,
      name: 'New Tag',
      active: true,
    });
    // SET(6) replaces the link made by the earlier CREATE(0).
    expect(state.partnerCategoryMember).toEqual([
      { partnerId: 100n, categoryId: 1n },
      { partnerId: 100n, categoryId: 2n },
    ]);
  });

  test('write applies UPDATE(1), DELETE(2), UNLINK(3), LINK(4), CLEAR(5)', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n, [1n, 2n])],
      partnerCategory: seedCategories(),
      partnerCategoryMember: [
        { partnerId: 5n, categoryId: 1n },
        { partnerId: 5n, categoryId: 2n },
      ],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'write',
          args: [
            [5],
            {
              category_id: [
                [1, 2, { name: 'Gold', color: 4 }],
                [3, 1, 0],
                [2, 3, 0],
                [5, 0, 0],
                [4, 2, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.partnerCategory).toEqual([
      { id: 1n, name: 'VIP', color: 1, active: true, parentId: null },
      { id: 2n, name: 'Gold', color: 4, active: true, parentId: null },
    ]);
    expect(state.partnerCategoryMember).toEqual([{ partnerId: 5n, categoryId: 2n }]);
  });

  test('write applies commands to every target partner id', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n, [1n]), partnerRow(6n, [2n])],
      partnerCategory: seedCategories(),
      partnerCategoryMember: [
        { partnerId: 5n, categoryId: 1n },
        { partnerId: 6n, categoryId: 2n },
      ],
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method: 'write',
        args: [[5, 6], { category_id: [[6, 0, [3]]] }],
      },
      sessionUser,
    );
    expect(state.partnerCategoryMember).toEqual([
      { partnerId: 5n, categoryId: 3n },
      { partnerId: 6n, categoryId: 3n },
    ]);
  });

  test('web_save creates and reads category_id projected from the same transaction', async () => {
    const { prisma } = writePrisma({ partnerCategory: seedCategories() });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'web_save',
          args: [
            [],
            {
              name: 'Alice',
              category_id: [
                [4, 1, 0],
                [0, 0, { name: 'Fresh' }],
              ],
            },
          ],
          kwargs: { specification: { name: {}, category_id: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 100, name: 'Alice', category_id: [1, 101] }]);
  });

  test('web_save writes commands and projects the updated category_id', async () => {
    const { prisma } = writePrisma({
      partner: [partnerRow(5n, [1n])],
      partnerCategory: seedCategories(),
      partnerCategoryMember: [{ partnerId: 5n, categoryId: 1n }],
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
              category_id: [
                [3, 1, 0],
                [4, 2, 0],
              ],
            },
          ],
          kwargs: { specification: { category_id: {} } },
        },
        sessionUser,
      ),
    ).toEqual([{ id: 5, category_id: [2] }]);
  });
});
