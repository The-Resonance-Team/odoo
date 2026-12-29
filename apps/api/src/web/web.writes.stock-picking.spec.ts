import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { header, lineRow, pickingRow, sessionUser, writePrisma } from './web.picking.spec-support';

describe('stock.move.line read descriptor and move_line_ids projection', () => {
  test('fields_get and read expose move_line_ids as an id list', async () => {
    const { prisma } = writePrisma({
      stockPicking: [pickingRow()],
      stockMoveLine: [lineRow(21n, 10n), lineRow(22n, 10n)],
    });
    expect(
      await callModel(prisma, {
        model: 'stock.picking',
        method: 'fields_get',
        args: [['move_line_ids'], ['type', 'string', 'relation']],
      }),
    ).toEqual({
      move_line_ids: { type: 'one2many', string: 'Operations', relation: 'stock.move.line' },
    });
    expect(
      await callModel(prisma, {
        model: 'stock.picking',
        method: 'read',
        args: [[10], ['name', 'move_line_ids']],
      }),
    ).toEqual([{ id: 10, name: 'WH/OUT/0001', move_line_ids: [21, 22] }]);
  });

  test('stock.move.line fields_get and read project its minimal field set', async () => {
    const { prisma } = writePrisma({
      stockMoveLine: [lineRow(21n, 10n, { quantity: 3, lotName: 'LOT-A', picked: true })],
    });
    expect(
      await callModel(prisma, {
        model: 'stock.move.line',
        method: 'fields_get',
        args: [
          ['picking_id', 'quantity', 'state', 'lot_name'],
          ['type', 'string'],
        ],
      }),
    ).toEqual({
      picking_id: { type: 'many2one', string: 'Transfer' },
      quantity: { type: 'float', string: 'Quantity' },
      state: { type: 'selection', string: 'Status' },
      lot_name: { type: 'char', string: 'Lot/Serial Number Name' },
    });
    expect(
      await callModel(prisma, {
        model: 'stock.move.line',
        method: 'read',
        args: [
          [21],
          [
            'picking_id',
            'product_id',
            'uom_id',
            'location_id',
            'location_dest_id',
            'quantity',
            'quantity_product_uom',
            'picked',
            'lot_name',
            'state',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 21,
        picking_id: [10, 'WH/OUT/0001'],
        product_id: [30, 'Chair'],
        uom_id: [4, 'Units'],
        location_id: [10, 'WH/Stock'],
        location_dest_id: [11, 'Partners/Customers'],
        quantity: 3,
        quantity_product_uom: 2,
        picked: true,
        lot_name: 'LOT-A',
        state: 'draft',
      },
    ]);
  });
});

describe('stock.picking writes', () => {
  test('create derives header defaults from the picking type and applies line commands 0-4', async () => {
    const { prisma, state } = writePrisma({
      stockPicking: [],
      stockMoveLine: [
        lineRow(11n, 100n, { quantity: 1 }),
        lineRow(12n, null),
        lineRow(13n, 10n),
        lineRow(14n, null),
      ],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'stock.picking',
          method: 'create',
          args: [
            {
              ...header,
              move_line_ids: [
                [0, 0, { product_id: 30, quantity: 3, lot_name: 'LOT-A' }],
                [1, 11, { quantity: 5, picked: true }],
                [2, 12, 0],
                [3, 13, 0],
                [4, 14, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.stockPicking).toHaveLength(1);
    expect(state.stockPicking[0]).toMatchObject({
      id: 100n,
      name: 'WH/OUT/0099',
      pickingTypeId: 3n,
      locationId: 10n,
      locationDestId: 11n,
      moveType: 'direct',
      companyId: 1n,
      priority: '0',
      isLocked: true,
    });
    expect(state.stockMoveLine.map((line) => [line.id, line.pickingId])).toEqual([
      [11n, 100n],
      [13n, null],
      [14n, 100n],
      [101n, 100n],
    ]);
    expect(state.stockMoveLine.find((line) => line.id === 101n)).toMatchObject({
      pickingId: 100n,
      companyId: 1n,
      locationId: 10n,
      locationDestId: 11n,
      uomId: 4n,
      productId: 30n,
      quantity: 3,
      lotName: 'LOT-A',
    });
    expect(state.stockMoveLine.find((line) => line.id === 11n)).toMatchObject({
      pickingId: 100n,
      quantity: 5,
      picked: true,
    });
  });

  test('write applies CLEAR(5) and SET(6) by nulling the inverse FK, not deleting lines', async () => {
    const { prisma, state } = writePrisma({
      stockPicking: [pickingRow()],
      stockMoveLine: [lineRow(11n, 10n), lineRow(12n, 10n), lineRow(21n, null, { quantity: 7 })],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'stock.picking',
          method: 'write',
          args: [
            [10],
            {
              origin: 'SO002',
              priority: '1',
              move_line_ids: [
                [5, 0, 0],
                [6, 0, [21]],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.stockPicking[0]).toMatchObject({ origin: 'SO002', priority: '1' });
    expect(state.stockMoveLine.map((line) => [line.id, line.pickingId])).toEqual([
      [11n, null],
      [12n, null],
      [21n, 10n],
    ]);
  });

  test('web_save creates and writes header plus lines in one transaction', async () => {
    const { prisma, state } = writePrisma({ stockPicking: [], stockMoveLine: [] });
    const created = await callModel(
      prisma,
      {
        model: 'stock.picking',
        method: 'web_save',
        args: [
          [],
          {
            ...header,
            move_line_ids: [[0, 0, { product_id: 30, quantity: 4 }]],
          },
          { name: {}, location_id: {}, move_line_ids: {} },
        ],
      },
      sessionUser,
    );
    expect(created).toEqual([
      {
        id: 100,
        name: 'WH/OUT/0099',
        location_id: [10, 'WH/Stock'],
        move_line_ids: [101],
      },
    ]);
    expect(
      await callModel(
        prisma,
        {
          model: 'stock.picking',
          method: 'web_save',
          args: [
            [100],
            {
              origin: 'WEB',
              move_line_ids: [[0, 0, { product_id: 30, quantity: 1 }]],
            },
            { origin: {}, move_line_ids: {} },
          ],
        },
        sessionUser,
      ),
    ).toEqual([{ id: 100, origin: 'WEB', move_line_ids: [101, 102] }]);
    expect(state.stockMoveLine).toHaveLength(2);
  });
});
