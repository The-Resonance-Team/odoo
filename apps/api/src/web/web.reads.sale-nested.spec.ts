import { describe, expect, test } from 'bun:test';

import * as purchase from './web.purchase-order.spec-support';
import { callModel } from './web.orm';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

const pair = { fields: { id: {}, display_name: {} } };
const flags = { product_updatable: {}, product_uom_readonly: {} };
const context = {
  state: 'draft',
  locked: false,
  product_updatable: true,
  product_uom_readonly: false,
};
const model = 'sale.order';

function fixture(line = {}) {
  return writePrisma({
    saleOrder: [
      orderRow(),
      orderRow({ id: 20n, name: 'S20', state: 'cancel' }),
      orderRow({ id: 30n }),
    ],
    saleOrderLine: [
      lineRow(12n, 10n),
      lineRow(11n, 10n, line),
      lineRow(13n, 10n, { sequence: 1 }),
      lineRow(21n, 20n),
    ],
  });
}

function read(fields: unknown, ids = [10]) {
  return callModel(fixture({ qtyDelivered: 'bad' }).prisma, {
    model,
    method: 'web_read',
    args: [ids, { order_line: { fields } }],
  });
}

describe('sale.order fields-only nested lines', () => {
  test('purchase order lines keep their existing ids', async () => {
    const { prisma } = purchase.writePrisma({
      purchaseOrder: [purchase.orderRow()],
      purchaseOrderLine: [purchase.lineRow(11n, 10n)],
    });
    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'web_read',
        args: [[10], { order_line: { fields: { name: {} }, limit: 1 } }],
      }),
    ).toEqual([{ id: 10, order_line: [11] }]);
  });

  test('stale parent relation cannot disclose a moved line', async () => {
    const { prisma } = writePrisma({
      saleOrder: [orderRow({ saleOrderLines: [{ id: 21n }] }), orderRow({ id: 20n })],
      saleOrderLine: [lineRow(21n, 20n)],
    });
    expect(
      await callModel(prisma, {
        model,
        method: 'web_read',
        args: [[10], { order_line: { fields: { name: {} } } }],
      }),
    ).toEqual([{ id: 10, order_line: [] }]);
  });

  test('requested parent order, sequence/id ties, actual owners and many2one pairs', async () => {
    const { prisma } = fixture();
    const parents = [
      [20, [21]],
      [30, []],
      [10, [13, 11, 12]],
    ] as const;
    expect(
      await callModel(prisma, {
        model,
        method: 'web_read',
        args: [
          [20, 30, 10],
          {
            partner_id: pair,
            order_line: { fields: { order_id: pair, product_id: pair, ...flags } },
          },
        ],
        kwargs: { context },
      }),
    ).toEqual(
      parents.map(([id, lines]) => ({
        id,
        partner_id: { id: 5, display_name: 'Alice' },
        order_line: lines.map((line) => ({
          id: line,
          order_id: { id, display_name: id === 20 ? 'S20' : 'S00010' },
          product_id: { id: 30, display_name: 'Chair' },
          product_updatable: id !== 20,
          product_uom_readonly: id === 20,
        })),
      })),
    );
  });
  test('page count, order and offset exclude corrupt off-page lines', async () => {
    const { prisma } = fixture({ qtyDelivered: 'bad' });
    expect(
      await callModel(prisma, {
        model,
        method: 'web_search_read',
        args: [[]],
        kwargs: {
          order: 'id asc',
          offset: 1,
          limit: 1,
          context,
          specification: { name: {}, order_line: { fields: { product_updatable: {} } } },
        },
      }),
    ).toEqual({
      length: 3,
      records: [{ id: 20, name: 'S20', order_line: [{ id: 21, product_updatable: false }] }],
    });
  });
  test.each([{}, { id: {} }, { name: {} }, { price_unit: {} }, { product_uom_readonly: {} }])(
    'projection local %j',
    async (fields) => {
      expect(await read(fields)).toEqual([
        {
          id: 10,
          order_line: [13, 11, 12].map((id) => ({
            id,
            ...('name' in fields ? { name: `Line ${id}` } : {}),
            ...('price_unit' in fields ? { price_unit: 100 } : {}),
            ...('product_uom_readonly' in fields ? { product_uom_readonly: false } : {}),
          })),
        },
      ]);
    },
  );
  test.each(['read', 'search_read', 'web_read', 'web_search_read'])(
    '%s ids control',
    async (method) => {
      const { prisma } = fixture();
      const response = await callModel(prisma, {
        model,
        method,
        args: [
          method.includes('search') ? [['id', '=', 10]] : [10],
          method.startsWith('web') ? { order_line: {} } : ['order_line'],
        ],
      });
      const records = [{ id: 10, order_line: [13, 11, 12] }];
      expect(response).toEqual(method === 'web_search_read' ? { length: 1, records } : records);
    },
  );
  test('empty reads', async () => {
    expect(await read(flags, [])).toEqual([]);
    expect(
      await callModel(fixture().prisma, {
        model,
        method: 'web_search_read',
        args: [[['id', '=', 99]], { order_line: { fields: flags } }],
      }),
    ).toEqual({ length: 0, records: [] });
  });
  test.each(
    [null, [], false, { name: [] }, { missing: {} }, { order_id: { fields: { state: {} } } }].map(
      (fields) => ({ fields }),
    ),
  )('invalid fields %j', async ({ fields }) => {
    await expect(read(fields)).rejects.toMatchObject({ status: 400 });
  });
  test.each(['order', 'limit', 'context'])(
    'explicit %s rejected even on empty page',
    async (key) => {
      await expect(
        callModel(fixture().prisma, {
          model,
          method: 'web_search_read',
          args: [
            [['id', '=', 99]],
            { order_line: { fields: flags, [key]: key === 'order' ? 'id wrong' : false } },
          ],
        }),
      ).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining(`order_line: ${key} `),
      });
    },
  );
  test('web_name_search uses the same projection', async () => {
    expect(
      await callModel(fixture().prisma, {
        model,
        method: 'web_name_search',
        args: ['S20'],
        kwargs: { specification: { order_line: { fields: {} } } },
      }),
    ).toEqual([{ id: 20, order_line: [{ id: 21 }] }]);
  });
});

function save(db: ReturnType<typeof writePrisma>, ids: number[], values: object, fields: object) {
  return callModel(
    db.prisma,
    {
      model,
      method: 'web_save',
      args: [ids, values],
      kwargs: { specification: { amount_total: {}, order_line: { fields } } },
    },
    sessionUser,
  );
}

describe('in-transaction nested web_save', () => {
  test('new order and new line', async () => {
    const db = writePrisma();
    expect(
      await save(
        db,
        [],
        { ...header, order_line: [[0, 0, { name: 'New', price_unit: 7 }]] },
        { name: {}, ...flags },
      ),
    ).toEqual([
      {
        id: 100,
        amount_total: 7,
        order_line: [
          { id: 101, name: 'New', product_updatable: true, product_uom_readonly: false },
        ],
      },
    ]);
  });
  test('renamed owner, cleared product and moved line reflect transaction state', async () => {
    const db = writePrisma({
      saleOrder: [orderRow(), orderRow({ id: 20n, state: 'sale', locked: true })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    expect(
      await save(
        db,
        [10, 20],
        { name: 'Changed', order_line: [[1, 11, { product_id: false, order_id: 20 }]] },
        { order_id: pair, product_id: pair, ...flags },
      ),
    ).toEqual([
      { id: 10, amount_total: 0, order_line: [] },
      {
        id: 20,
        amount_total: 100,
        order_line: [
          {
            id: 11,
            order_id: { id: 20, display_name: 'Changed' },
            product_id: false,
            product_updatable: false,
            product_uom_readonly: true,
          },
        ],
      },
    ]);
  });
  test('late flag failure rolls back header, create, edit, delete, move and both totals', async () => {
    const db = fixture({ qtyDelivered: 'bad' });
    const before = structuredClone(db.state);
    await expect(
      save(
        db,
        [10],
        {
          name: 'Rollback',
          order_line: [
            [0, 0, { name: 'Created', price_unit: 8 }],
            [1, 12, { price_unit: 4 }],
            [2, 13, 0],
            [1, 12, { order_id: 30 }],
          ],
        },
        flags,
      ),
    ).rejects.toThrow('invalid stored sales');
    expect(db.state).toEqual(before);
  });
});
