import { describe, expect, test } from 'bun:test';
import { BadRequestException } from '@nestjs/common';

import { callModel } from './web.orm';
import { childRow, partnerRow, sessionUser, writePrisma } from './web.x2many.spec-support';

describe('res.partner.child_ids validation and rollback', () => {
  test.each([
    ['a non-list SET argument', [[6, 0, 'not-a-list']]],
    ['an unknown opcode', [[9, 0, 0]]],
    ['a zero related id', [[4, 0, 0]]],
    ['a negative SET id', [[6, 0, [1, -2]]]],
    ['an unknown comodel field', [[0, 0, { nope: 'X' }]]],
    ['a wrong comodel name type', [[0, 0, { name: 5 }]]],
    ['a wrong comodel color type', [[1, 11, { color: 'red' }]]],
    ['an x2many value in comodel values', [[1, 11, { child_ids: [] }]]],
    ['a non-list command value', { 0: [4, 11, 0] }],
  ])('rejects %s with 400 and no writes', async (_label, value) => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, 5n)],
    });
    await expect(
      callModel(
        prisma,
        { model: 'res.partner', method: 'write', args: [[5], { name: 'X', child_ids: value }] },
        sessionUser,
      ),
    ).rejects.toThrow(BadRequestException);
    expect(state.partner).toEqual([partnerRow(5n), childRow(11n, 5n)]);
  });

  test('an unknown child id is a 400 and rolls back earlier commands in the transaction', async () => {
    const { prisma, state } = writePrisma({
      partner: [partnerRow(5n), childRow(11n, 5n)],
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
              child_ids: [
                [5, 0, 0],
                [4, 999, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('unknown related record id(s) 999');
    expect(state.partner).toEqual([partnerRow(5n), childRow(11n, 5n)]);
  });

  test('a failed child create rolls back the parent row and earlier links', async () => {
    let calls = 0;
    const { prisma, state } = writePrisma({
      partner: [childRow(11n, null)],
      onCreatePartner: () => {
        calls++;
        if (calls === 2) throw new Error('simulated child create failure');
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
              name: 'Acme',
              child_ids: [
                [4, 11, 0],
                [0, 0, { name: 'Doomed' }],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('simulated child create failure');
    expect(state.partner).toEqual([childRow(11n, null)]);
  });
});
