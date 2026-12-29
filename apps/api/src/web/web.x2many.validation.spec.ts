import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
import { partnerRow, seedCategories, sessionUser, writePrisma } from './web.x2many.spec-support';

describe('res.partner.category_id read and metadata', () => {
  test('fields_get describes category_id as a many2many to res.partner.category', async () => {
    expect(
      await callModel(prismaWith({}), {
        model: 'res.partner',
        method: 'fields_get',
        args: [['category_id']],
      }),
    ).toEqual({
      category_id: { type: 'many2many', string: 'Tags', relation: 'res.partner.category' },
    });
  });

  test('read, search_read and web_read project category_id as an id list', async () => {
    const prisma = prismaWith({ partner: { findMany: async () => [partnerRow(5n, [3n, 1n])] } });
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'read',
        args: [[5], ['category_id']],
      }),
    ).toEqual([{ id: 5, category_id: [3, 1] }]);
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'search_read',
        args: [],
        kwargs: { fields: ['category_id'] },
      }),
    ).toEqual([{ id: 5, category_id: [3, 1] }]);
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[5]],
        kwargs: { specification: { category_id: {} } },
      }),
    ).toEqual([{ id: 5, category_id: [3, 1] }]);
  });
});

describe('many2many strict validation and rollback', () => {
  test.each([
    ['a non-list SET argument', [[6, 0, 'not-a-list']]],
    ['an unknown opcode', [[9, 0, 0]]],
    ['a zero related id', [[4, 0, 0]]],
    ['a negative SET id', [[6, 0, [1, -2]]]],
    ['an unknown comodel field', [[0, 0, { nope: 'X' }]]],
    ['a missing required comodel name', [[0, 0, {}]]],
    ['a wrong comodel name type', [[0, 0, { name: 5 }]]],
    ['a wrong comodel color type', [[1, 1, { color: 'red' }]]],
    ['an x2many value in comodel values', [[1, 1, { tag_ids: [] }]]],
    ['a non-list command value', { 0: [4, 1, 0] }],
  ])('rejects %s with 400 and no writes', async (_label, value) => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n, [1n])],
      partnerCategory: seedCategories(),
      partnerCategoryMember: [{ partnerId: 5n, categoryId: 1n }],
    });
    await expect(
      callModel(
        prisma,
        { model: 'res.partner', method: 'write', args: [[5], { name: 'X', category_id: value }] },
        sessionUser,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(state.partner).toEqual([partnerRow(5n, [1n])]);
    expect(state.partnerCategory).toEqual(seedCategories());
    expect(state.partnerCategoryMember).toEqual([{ partnerId: 5n, categoryId: 1n }]);
  });

  test('an unknown related id is a 400 and rolls back earlier commands in the transaction', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n, [1n])],
      partnerCategory: seedCategories(),
      partnerCategoryMember: [{ partnerId: 5n, categoryId: 1n }],
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'write',
          args: [
            [5],
            {
              name: 'Changed',
              category_id: [
                [5, 0, 0],
                [4, 999, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('unknown related record id(s) 999');
    expect(state.partner).toEqual([partnerRow(5n, [1n])]);
    expect(state.partnerCategoryMember).toEqual([{ partnerId: 5n, categoryId: 1n }]);
  });

  test('a failed create command rolls back the parent row and earlier links', async () => {
    let calls = 0;
    const { prisma, state } = writePrisma({
      partnerCategory: seedCategories(),
      onCreateCategory: () => {
        calls++;
        if (calls === 1) throw new Error('simulated category create failure');
      },
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'create',
          args: [
            {
              name: 'Alice',
              category_id: [
                [4, 1, 0],
                [0, 0, { name: 'Doomed' }],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('simulated category create failure');
    expect(state.partner).toEqual([]);
    expect(state.partnerCategory).toEqual(seedCategories());
    expect(state.partnerCategoryMember).toEqual([]);
  });

  test('one2many commands remain explicitly unsupported', async () => {
    const { prisma } = writePrisma({ partner: [partnerRow(5n)] });
    const { partnerModel } = await import('./web.models.partner');
    const descriptor = {
      ...partnerModel,
      fields: {
        ...partnerModel.fields,
        bank_ids: { type: 'one2many', string: 'Bank Accounts', relation: 'res.partner.bank' },
      },
    };
    await expect(
      callModel(
        prisma,
        { model: 'res.partner', method: 'write', args: [[5], { bank_ids: [[4, 1, 0]] }] },
        sessionUser,
      ),
    ).rejects.toThrow('res.partner has no field bank_ids');
    const { write } = await import('./web.writes');
    await expect(
      write(prisma, descriptor, [5n], { bank_ids: [[4, 1, 0]] }, sessionUser),
    ).rejects.toThrow('requires relation-table metadata');
  });
});
