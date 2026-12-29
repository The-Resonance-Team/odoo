import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
import { childRow, partnerRow, sessionUser, writePrisma } from './web.x2many.spec-support';

describe('res.partner.child_ids one2many read and metadata', () => {
  test('fields_get describes child_ids as a one2many to res.partner', async () => {
    expect(
      await callModel(prismaWith({}), {
        model: 'res.partner',
        method: 'fields_get',
        args: [['child_ids']],
      }),
    ).toEqual({
      child_ids: { type: 'one2many', string: 'Related Contacts', relation: 'res.partner' },
    });
  });

  test('read, search_read and web_read project child_ids as an id list', async () => {
    const prisma = prismaWith({
      partner: { findMany: async () => [partnerRow(5n, [], [13n, 11n])] },
    });
    expect(
      await callModel(prisma, { model: 'res.partner', method: 'read', args: [[5], ['child_ids']] }),
    ).toEqual([{ id: 5, child_ids: [13, 11] }]);
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'search_read',
        args: [],
        kwargs: { fields: ['child_ids'] },
      }),
    ).toEqual([{ id: 5, child_ids: [13, 11] }]);
    expect(
      await callModel(prisma, {
        model: 'res.partner',
        method: 'web_read',
        args: [[5]],
        kwargs: { specification: { child_ids: {} } },
      }),
    ).toEqual([{ id: 5, child_ids: [13, 11] }]);
  });
});

describe('res.partner.child_ids one2many writes', () => {
  test('create applies CREATE(0) with the inverse FK to the new parent', async () => {
    const { prisma, state } = writePrisma({ partner: [childRow(11n, null)] });
    expect(
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method: 'create',
          args: [
            {
              name: 'Acme',
              child_ids: [
                [0, 0, { name: 'Bob', email: 'bob@example.com', parent_id: false }],
                [4, 11, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(100);
    // The parent_id inside the command values cannot override the inverse FK.
    expect(state.partner).toContainEqual(
      expect.objectContaining({
        id: 101n,
        name: 'Bob',
        email: 'bob@example.com',
        parentId: 100n,
        type: 'contact',
        active: true,
        isCompany: false,
        color: 0,
      }),
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBe(100n);
    expect(state.partner.find((row) => row.id === 100n)).toMatchObject({
      name: 'Acme',
      completeName: 'Acme',
    });
  });

  test('create SET(6) links existing children without touching other parents', async () => {
    const { prisma, state } = writePrisma({
      partner: [childRow(11n, null), childRow(12n, 9n)],
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method: 'create',
        args: [{ name: 'Acme', child_ids: [[6, 0, [11, 12]]] }],
      },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBe(100n);
    expect(state.partner.find((row) => row.id === 12n)?.parentId).toBe(100n);
  });

  test('write applies UPDATE(1) and DELETE(2) to child rows', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, 5n), childRow(12n, 5n), childRow(20n, 9n)],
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
              child_ids: [
                [1, 11, { name: 'Bobby', city: 'Hanoi' }],
                [2, 12, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.partner.find((row) => row.id === 11n)).toMatchObject({
      name: 'Bobby',
      city: 'Hanoi',
      parentId: 5n,
    });
    expect(state.partner.some((row) => row.id === 12n)).toBe(false);
    expect(state.partner.find((row) => row.id === 20n)?.parentId).toBe(9n);
  });

  test('write applies UNLINK(3) and LINK(4) via the inverse FK', async () => {
    const { prisma, state } = writePrisma({
      partner: [
        partnerRow(5n),
        childRow(11n, 5n),
        childRow(12n, 5n),
        childRow(13n, null),
        childRow(14n, 9n),
      ],
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method: 'write',
        args: [
          [5],
          {
            child_ids: [
              [3, 11, 0],
              [4, 13, 0],
            ],
          },
        ],
      },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBeNull();
    expect(state.partner.find((row) => row.id === 12n)?.parentId).toBe(5n);
    expect(state.partner.find((row) => row.id === 13n)?.parentId).toBe(5n);
    expect(state.partner.find((row) => row.id === 14n)?.parentId).toBe(9n);
  });

  test('write applies CLEAR(5) by clearing every current child inverse FK', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, 5n), childRow(12n, 5n), childRow(13n, 9n)],
    });
    await callModel(
      prisma,
      { model: 'res.partner', method: 'write', args: [[5], { child_ids: [[5, 0, 0]] }] },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBeNull();
    expect(state.partner.find((row) => row.id === 12n)?.parentId).toBeNull();
    expect(state.partner.find((row) => row.id === 13n)?.parentId).toBe(9n);
  });

  test('write applies SET(6) by linking listed ids and clearing the rest', async () => {
    const { prisma, state } = writePrisma({
      partner: [
        partnerRow(5n),
        childRow(11n, 5n),
        childRow(12n, 5n),
        childRow(13n, null),
        childRow(14n, 9n),
      ],
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method: 'write',
        args: [[5], { child_ids: [[6, 0, [11, 13]]] }],
      },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBe(5n);
    expect(state.partner.find((row) => row.id === 12n)?.parentId).toBeNull();
    expect(state.partner.find((row) => row.id === 13n)?.parentId).toBe(5n);
    expect(state.partner.find((row) => row.id === 14n)?.parentId).toBe(9n);
  });

  test('write SET(6) with an empty list clears every current child', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, 5n), childRow(12n, 5n)],
    });
    await callModel(
      prisma,
      { model: 'res.partner', method: 'write', args: [[5], { child_ids: [[6, 0, []]] }] },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBeNull();
    expect(state.partner.find((row) => row.id === 12n)?.parentId).toBeNull();
  });

  test('write applies ordered command sequences across all commands 0-6', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, 5n), childRow(12n, 5n), childRow(13n, null)],
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method: 'write',
        args: [
          [5],
          {
            child_ids: [
              [1, 11, { name: 'Updated' }],
              [4, 13, 0],
              [0, 0, { name: 'Fresh' }],
              [3, 12, 0],
              [6, 0, [11, 13]],
              [2, 12, 0],
            ],
          },
        ],
      },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)).toMatchObject({
      name: 'Updated',
      parentId: 5n,
    });
    expect(state.partner.find((row) => row.id === 13n)?.parentId).toBe(5n);
    // SET(6) clears the child created by the preceding CREATE(0).
    expect(state.partner.find((row) => row.id === 100n)?.parentId).toBeNull();
    expect(state.partner.some((row) => row.id === 12n)).toBe(false);
  });

  test('write applies commands to every target partner id', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), partnerRow(6n), childRow(11n, null)],
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method: 'write',
        args: [[5, 6], { child_ids: [[0, 0, { name: 'Branch' }]] }],
      },
      sessionUser,
    );
    expect(state.partner.filter((row) => row.name === 'Branch').map((row) => row.parentId)).toEqual(
      [5n, 6n],
    );
    // LINK/SET target the last parent id, like Odoo's One2many.write_batch (recs[-1]).
    await callModel(
      prisma,
      { model: 'res.partner', method: 'write', args: [[5, 6], { child_ids: [[4, 11, 0]] }] },
      sessionUser,
    );
    expect(state.partner.find((row) => row.id === 11n)?.parentId).toBe(6n);
  });
});
