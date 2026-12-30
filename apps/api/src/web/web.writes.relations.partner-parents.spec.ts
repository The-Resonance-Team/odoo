import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { childRow, partnerRow, writePrisma } from './web.x2many.spec-support';

const methods = ['write', 'web_save'] as const;

describe('Wave 95 partner noncascade inverse compatibility', () => {
  test.each(methods)(
    '%s external UPDATE then UNLINK clears rather than deletes',
    async (method) => {
      const { prisma, state } = writePrisma({
        partner: [partnerRow(5n), partnerRow(9n), childRow(11n, 5n)],
      });
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method,
          args: [
            [5],
            {
              child_ids: [
                [1, 11, { parent_id: [9, 'Destination'] }],
                [3, 11, 0],
              ],
            },
          ],
          kwargs: { specification: { child_ids: {} } },
        },
        7n,
      );
      expect(state.partner.find((row) => row.id === 11n)).toMatchObject({ parentId: null });
      expect(state.partner).toHaveLength(3);
    },
  );

  test.each(methods)('%s external UPDATE survives clearing the source', async (method) => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), partnerRow(9n), childRow(11n, 5n)],
    });
    await callModel(
      prisma,
      {
        model: 'res.partner',
        method,
        args: [
          [5],
          {
            child_ids: [
              [1, 11, { parent_id: 9 }],
              [5, 0, 0],
            ],
          },
        ],
        kwargs: { specification: { child_ids: {} } },
      },
      7n,
    );
    expect(state.partner.find((row) => row.id === 11n)).toMatchObject({ parentId: 9n });
    expect(state.partner).toHaveLength(3);
  });
});
