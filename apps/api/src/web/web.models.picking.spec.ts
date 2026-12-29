import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const pickingRow = (overrides: Record<string, unknown> = {}) => ({
  id: 7n,
  name: 'WH/OUT/0001',
  origin: 'SO001',
  state: 'assigned',
  moveType: 'direct',
  priority: '0',
  scheduledDate: new Date('2026-04-01T08:00:00Z'),
  dateDeadline: new Date('2026-04-02T08:00:00Z'),
  dateDone: null,
  isLocked: true,
  partner: { id: 5n, name: 'Azure Interior' },
  company: { id: 1n, name: 'My Company' },
  user: { id: 2n, login: 'admin', partner: { name: 'Mitchell Admin' } },
  pickingType: { id: 3n, name: { en_US: 'Delivery Orders' } },
  location: { id: 10n, name: 'Stock', completeName: 'WH/Stock' },
  locationDest: { id: 11n, name: 'Customers', completeName: 'Partners/Customers' },
  backorder: null,
  ...overrides,
});

// Odoo 20: stock.picking reads through the generic web model surface (minimal).
describe('stock.picking adapter', () => {
  test('read projects the requested header fields with Odoo names', async () => {
    const prisma = prismaWith({ stockPicking: { findMany: async () => [pickingRow()] } });
    expect(
      await callModel(prisma, {
        model: 'stock.picking',
        method: 'read',
        args: [
          [7],
          [
            'name',
            'origin',
            'partner_id',
            'scheduled_date',
            'state',
            'picking_type_id',
            'location_id',
            'location_dest_id',
            'company_id',
            'user_id',
            'move_type',
            'priority',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 7,
        name: 'WH/OUT/0001',
        origin: 'SO001',
        partner_id: [5, 'Azure Interior'],
        scheduled_date: '2026-04-01 08:00:00',
        state: 'assigned',
        picking_type_id: [3, 'Delivery Orders'],
        location_id: [10, 'WH/Stock'],
        location_dest_id: [11, 'Partners/Customers'],
        company_id: [1, 'My Company'],
        user_id: [2, 'Mitchell Admin'],
        move_type: 'direct',
        priority: '0',
      },
    ]);
  });

  test('search_read filters by domain and projects fields', async () => {
    const prisma = prismaWith({
      stockPicking: {
        findMany: async () => [
          pickingRow({ id: 7n, name: 'WH/OUT/0001', state: 'assigned' }),
          pickingRow({
            id: 8n,
            name: 'WH/OUT/0002',
            state: 'draft',
            origin: null,
            dateDeadline: null,
            dateDone: null,
            partner: null,
            user: null,
            backorder: { id: 7n, name: 'WH/OUT/0001' },
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'stock.picking',
      method: 'search_read',
      args: [],
      kwargs: {
        domain: [['state', '=', 'draft']],
        fields: ['name', 'state', 'partner_id', 'user_id', 'backorder_id', 'origin'],
      },
    })) as Record<string, unknown>[];
    expect(records).toEqual([
      {
        id: 8,
        name: 'WH/OUT/0002',
        state: 'draft',
        partner_id: false,
        user_id: false,
        backorder_id: [7, 'WH/OUT/0001'],
        origin: false,
      },
    ]);
  });

  test('name_search returns id/name pairs', async () => {
    const prisma = prismaWith({
      stockPicking: {
        findMany: async () => [
          pickingRow({ id: 7n, name: 'WH/OUT/0001' }),
          pickingRow({ id: 8n, name: 'WH/OUT/0002' }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'stock.picking',
        method: 'name_search',
        args: [],
        kwargs: { name: 'WH/OUT/0002' },
      }),
    ).toEqual([[8, 'WH/OUT/0002']]);
  });

  test('fields_get exposes the minimal read field metadata', async () => {
    const fields = (await callModel(prismaWith({}), {
      model: 'stock.picking',
      method: 'fields_get',
      args: [['name', 'partner_id', 'scheduled_date', 'picking_type_id', 'state']],
    })) as Record<string, Record<string, unknown>>;
    expect(fields.name).toMatchObject({ type: 'char', string: 'Reference' });
    expect(fields.partner_id).toMatchObject({ type: 'many2one', relation: 'res.partner' });
    expect(fields.scheduled_date).toMatchObject({ type: 'datetime' });
    expect(fields.picking_type_id).toMatchObject({
      type: 'many2one',
      relation: 'stock.picking.type',
    });
    expect(fields.state).toMatchObject({ type: 'selection' });
  });

  test('move_line_ids projects the related line ids', async () => {
    const prisma = prismaWith({
      stockPicking: {
        findMany: async () => [pickingRow({ moveLines: [{ id: 21n }, { id: 22n }] })],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'stock.picking',
        method: 'read',
        args: [[7], ['move_line_ids']],
      }),
    ).toEqual([{ id: 7, move_line_ids: [21, 22] }]);
  });

  test('stock.picking writes require an authenticated session', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'stock.picking',
        method: 'write',
        args: [[7], { origin: 'X' }],
      }),
    ).rejects.toThrow('write access requires an authenticated session');
  });
});
