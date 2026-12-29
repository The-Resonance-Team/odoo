import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { header, lineRow, pickingRow, sessionUser, writePrisma } from './web.picking.spec-support';

describe('stock.picking validation and rollback', () => {
  test('rejects unknown fields, computed fields, bad dates, selections and null required values', async () => {
    const { prisma } = writePrisma();
    await expect(
      callModel(
        prisma,
        { model: 'stock.picking', method: 'create', args: [{ ...header, nope: 1 }] },
        sessionUser,
      ),
    ).rejects.toThrow('stock.picking has no field nope');
    await expect(
      callModel(
        prisma,
        { model: 'stock.picking', method: 'create', args: [{ ...header, display_name: 'X' }] },
        sessionUser,
      ),
    ).rejects.toThrow('is not writable by the rewrite model API');
    await expect(
      callModel(
        prisma,
        { model: 'stock.picking', method: 'create', args: [{ ...header, state: 'done' }] },
        sessionUser,
      ),
    ).rejects.toThrow('is not writable by the rewrite model API');
    await expect(
      callModel(
        prisma,
        { model: 'stock.picking', method: 'create', args: [{ origin: 'O' }] },
        sessionUser,
      ),
    ).rejects.toThrow('stock.picking.picking_type_id is required');
    for (const field of ['picking_type_id', 'location_id', 'location_dest_id', 'move_type']) {
      // eslint-disable-next-line no-await-in-loop -- each case validates before SQL
      await expect(
        callModel(
          prisma,
          { model: 'stock.picking', method: 'write', args: [[10], { [field]: false }] },
          sessionUser,
        ),
      ).rejects.toThrow(`stock.picking.${field} is required`);
    }
    await expect(
      callModel(
        prisma,
        {
          model: 'stock.picking',
          method: 'create',
          args: [{ ...header, scheduled_date: '2026-02-30 10:00:00' }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('is not a valid datetime');
    await expect(
      callModel(
        prisma,
        { model: 'stock.picking', method: 'write', args: [[10], { priority: '9' }] },
        sessionUser,
      ),
    ).rejects.toThrow('priority is not one of');
  });

  test('returns 400 instead of inventing ids when reference data is missing', async () => {
    const { prisma, state } = writePrisma({
      stockPicking: [],
      stockPickingType: [],
      productVariant: [],
      externalIdentifier: [],
    });
    await expect(
      callModel(prisma, { model: 'stock.picking', method: 'create', args: [header] }, sessionUser),
    ).rejects.toThrow('operation type 3 is not present in this database');

    // A picking type with defaults, but a line product with no UoM reference.
    const withType = writePrisma({
      stockPicking: [],
      stockMoveLine: [],
      productVariant: [],
      externalIdentifier: [],
    });
    await expect(
      callModel(
        withType.prisma,
        {
          model: 'stock.picking',
          method: 'create',
          args: [{ ...header, move_line_ids: [[0, 0, { quantity: 1 }]] }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('uom.product_uom_unit reference in this database');
    expect(withType.state.stockPicking).toHaveLength(0);
    expect(withType.state.stockMoveLine).toHaveLength(0);
    expect(state.stockPicking).toHaveLength(0);
  });

  test('rejects malformed line commands, unknown/read-only fields, bad values and unknown ids', async () => {
    const { prisma } = writePrisma({
      stockPicking: [pickingRow()],
      stockMoveLine: [lineRow(11n, 10n)],
    });
    const cases: unknown[] = [
      [[0, 0, { quantity: 'many' }]],
      [[0, 0, { no_such_field: 1 }]],
      [[0, 0, { state: 'done' }]],
      [[0, 0, { company_id: false }]],
      [[0, 0, { location_id: false }]],
      [[0, 0, { location_dest_id: false }]],
      [[0, 0, { uom_id: false }]],
      [[1, 11, { uom_id: false }]],
      [[6, 0, 21]],
      [[7, 0, 0]],
      [[1, 999, { quantity: 1 }]],
      [[2, 999, 0]],
      [[6, 0, [999]]],
      [
        [0, 0, { quantity: 1 }],
        [3, 999, 0],
      ],
    ];
    for (const commands of cases) {
      // eslint-disable-next-line no-await-in-loop -- each case validates before SQL
      await expect(
        callModel(
          prisma,
          {
            model: 'stock.picking',
            method: 'create',
            args: [{ ...header, move_line_ids: commands }],
          },
          sessionUser,
        ),
      ).rejects.toThrow();
    }
    await expect(
      callModel(
        prisma,
        { model: 'stock.move.line', method: 'write', args: [[11], { quantity: 3 }] },
        sessionUser,
      ),
    ).rejects.toThrow('stock.move.line is read-only');
  });

  test('a failure after SQL rolls back the header and all line commands', async () => {
    const { prisma, state } = writePrisma({
      stockPicking: [],
      stockMoveLine: [lineRow(11n, null)],
      onLineUpdate: (args) => {
        if (args.where.id === 11n) throw new Error('simulated DB constraint failure');
      },
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'stock.picking',
          method: 'create',
          args: [
            {
              ...header,
              move_line_ids: [
                [0, 0, { product_id: 30, quantity: 1 }],
                [1, 11, { quantity: 2 }],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('simulated DB constraint failure');
    expect(state.stockPicking).toHaveLength(0);
    expect(state.stockMoveLine).toHaveLength(1);
    expect(state.stockMoveLine[0]).toMatchObject({ id: 11n, pickingId: null, quantity: 2 });
  });
});
