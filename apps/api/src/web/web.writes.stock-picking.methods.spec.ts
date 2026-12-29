import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { lineRow, pickingRow, sessionUser, writePrisma } from './web.picking.spec-support';

describe('stock.picking generic methods', () => {
  test('generic default_get, copy, unlink/web_unlink and archive methods', async () => {
    const { prisma, state } = writePrisma({
      stockPicking: [pickingRow()],
      stockMoveLine: [lineRow(21n, 10n)],
    });
    expect(
      await callModel(prisma, {
        model: 'stock.picking',
        method: 'default_get',
        args: [
          [
            'name',
            'picking_type_id',
            'location_id',
            'location_dest_id',
            'move_type',
            'company_id',
            'priority',
            'is_locked',
            'move_line_ids',
          ],
        ],
      }),
    ).toEqual({
      name: false,
      picking_type_id: false,
      location_id: false,
      location_dest_id: false,
      move_type: false,
      company_id: false,
      priority: '0',
      is_locked: true,
      move_line_ids: [],
    });

    // copy duplicates header fields only (no line duplication); required
    // locations, policy and company are derived from the picking type.
    expect(
      await callModel(
        prisma,
        { model: 'stock.picking', method: 'copy', args: [[10], { origin: 'COPY' }] },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.stockPicking.find((row) => row.id === 100n)).toMatchObject({
      name: 'WH/OUT/0001',
      origin: 'COPY',
      pickingTypeId: 3n,
      locationId: 10n,
      locationDestId: 11n,
      moveType: 'direct',
      companyId: 1n,
    });
    expect(state.stockMoveLine).toHaveLength(1);

    // Odoo 20 stock.picking has no active field: archive methods reject with 400.
    for (const method of ['action_archive', 'action_unarchive', 'toggle_active']) {
      // eslint-disable-next-line no-await-in-loop -- each method tested in order
      await expect(
        callModel(prisma, { model: 'stock.picking', method, args: [[10]] }, sessionUser),
      ).rejects.toThrow('stock.picking has no field active');
    }

    expect(
      await callModel(
        prisma,
        { model: 'stock.picking', method: 'web_unlink', args: [[100]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'stock.picking', method: 'unlink', args: [[10]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.stockPicking).toHaveLength(0);
    // Prisma StockMoveLine.pickingId has onDelete: SetNull.
    expect(state.stockMoveLine.map((line) => line.pickingId)).toEqual([null]);
  });

  test('write requires an authenticated, non-public session', async () => {
    const { prisma } = writePrisma({
      stockPicking: [pickingRow()],
      externalIdentifier: [{ module: 'base', name: 'group_public', recordId: 99n }],
      userRoles: [99n],
    });
    await expect(
      callModel(prisma, { model: 'stock.picking', method: 'write', args: [[10], { note: 'x' }] }),
    ).rejects.toThrow('write access requires an authenticated session');
    await expect(
      callModel(
        prisma,
        { model: 'stock.picking', method: 'write', args: [[10], { note: 'x' }] },
        1n,
      ),
    ).rejects.toThrow('the public user cannot write records');
  });
});
