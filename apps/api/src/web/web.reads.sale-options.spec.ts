import { expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';
import { prismaWith } from './web.spec-support';

const model = 'sale.order';
const fields = { product_updatable: {} };

function fixture() {
  return writePrisma({
    saleOrder: [orderRow(), orderRow({ id: 20n, name: 'S20' }), orderRow({ id: 30n })],
    saleOrderLine: [
      lineRow(11n, 10n, { sequence: null }),
      lineRow(12n, 10n, { sequence: 0, qtyDelivered: 'bad' }),
      lineRow(13n, 10n, { sequence: -1 }),
      lineRow(14n, 10n, { sequence: -1 }),
      lineRow(21n, 20n, { sequence: 1 }),
      lineRow(22n, 20n, { sequence: 0 }),
    ],
  });
}

function read(config: object, ids = [10]) {
  return callModel(fixture().prisma, {
    model,
    method: 'web_read',
    args: [ids, { order_line: config }],
  });
}

test('order within each parent before expanding its prefix; invalid tail flags stay lazy', async () => {
  expect(await read({ fields, order: ' sequence aSc , id DeSC ', limit: 1 }, [20, 30, 10])).toEqual(
    [
      { id: 20, order_line: [{ id: 22, product_updatable: true }, { id: 21 }] },
      { id: 30, order_line: [] },
      {
        id: 10,
        order_line: [{ id: 14, product_updatable: true }, { id: 13 }, { id: 12 }, { id: 11 }],
      },
    ],
  );
});

test('client default and descending SQL null placement, stable ties and raw ids', async () => {
  expect(
    await read({ order: 'sequence ASC, id ASC', limit: 40, fields: { sequence: {} } }),
  ).toEqual([
    {
      id: 10,
      order_line: [
        { id: 13, sequence: -1 },
        { id: 14, sequence: -1 },
        { id: 12, sequence: 0 },
        { id: 11, sequence: false },
      ],
    },
  ]);
  expect(await read({ order: 'sequence desc' })).toEqual([
    { id: 10, order_line: [11, 12, 13, 14] },
  ]);
  expect(await read({ order: 'id DESC', limit: 0 })).toEqual([
    { id: 10, order_line: [14, 13, 12, 11] },
  ]);
  expect(await read({ limit: 1 })).toEqual([{ id: 10, order_line: [13, 14, 12, 11] }]);
});

test.each([false, null, ''])('preserves relation order for %j', async (order) => {
  expect(await read({ order, limit: null, fields: { name: {} } })).toEqual([
    { id: 10, order_line: [13, 14, 12, 11].map((id) => ({ id, name: `Line ${id}` })) },
  ]);
});

test('zero still validates line fields and skips nested detail; id-only never reads flags', async () => {
  const expected = [{ id: 10, order_line: [13, 14, 12, 11].map((id) => ({ id })) }];
  expect(await read({ fields, limit: 0 })).toEqual(expected);
  expect(
    await read({ fields: { id: {} }, order: 'sequence', limit: Number.MAX_SAFE_INTEGER }),
  ).toEqual(expected);
  await expect(read({ fields: { missing: {} }, limit: 0 })).rejects.toMatchObject({
    status: 400,
    message: expect.stringContaining('missing'),
  });
  await expect(read({ fields, limit: 3 })).rejects.toThrow('invalid stored sales');
});

for (const [option, invalid] of Object.entries({
  order: [
    ' ',
    'name',
    'id,',
    ',id',
    'id,,sequence',
    'id, null',
    'id wrong',
    'sequence NULLS LAST',
    'id + 1',
    [],
    ['id'],
    {},
    0,
    1,
    true,
  ],
  limit: [-1, 0.5, Number.MAX_SAFE_INTEGER + 1, '', '1', true, false, {}, []],
  context: [null, false, {}],
})) {
  test.each(invalid.map((value) => ({ value })))(
    'rejects ' + option + ' %j even without fields',
    async ({ value }) => {
      await expect(read({ [option]: value })).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining(`order_line: ${option} `),
      });
    },
  );
}

test('one bounded page load; remove stale and missing lines before counting details or placeholders', async () => {
  const db = writePrisma({
    saleOrder: [
      orderRow({ saleOrderLines: [99n, 21n, 13n, 12n, 11n].map((id) => ({ id })) }),
      orderRow({ id: 20n }),
      orderRow({ id: 30n }),
    ],
    saleOrderLine: [
      lineRow(21n, 20n),
      lineRow(13n, 10n),
      lineRow(12n, 10n),
      lineRow(11n, 20n),
      lineRow(31n, 30n),
    ],
  });
  const { saleOrder, saleOrderLine } = db.prisma.client;
  const batches: unknown[] = [];
  const prisma = prismaWith({
    saleOrder,
    saleOrderLine: {
      findMany(args: { where: { id: { in: bigint[] } } }) {
        batches.push(args.where.id.in);
        return saleOrderLine.findMany(args);
      },
    },
  });
  expect(
    await callModel(prisma, {
      model,
      method: 'web_search_read',
      args: [[]],
      kwargs: {
        order: 'id desc',
        offset: 1,
        limit: 2,
        specification: { order_line: { order: 'id desc', limit: 1, fields: { name: {} } } },
      },
    }),
  ).toEqual({
    length: 3,
    records: [
      { id: 20, order_line: [{ id: 21, name: 'Line 21' }, { id: 11 }] },
      { id: 10, order_line: [{ id: 13, name: 'Line 13' }, { id: 12 }] },
    ],
  });
  expect(batches).toHaveLength(1);
  expect(batches[0]).toEqual(expect.arrayContaining([11n, 12n, 13n, 21n, 99n]));
  expect(batches[0]).toHaveLength(5);
});

const specification = { order_line: { order: 'id desc', fields: { name: {} }, limit: 1 } };
const second = { id: 20, order_line: [{ id: 22, name: 'Line 22' }, { id: 21 }] };
test('name search and unfolded groups use the same sorted prefix', async () => {
  const { prisma } = fixture();
  expect(
    await callModel(prisma, {
      model,
      method: 'web_name_search',
      args: ['S20'],
      kwargs: { specification },
    }),
  ).toEqual([second]);
  expect(
    await callModel(prisma, {
      model,
      method: 'web_read_group',
      args: [],
      kwargs: {
        domain: [['id', '=', 20]],
        groupby: ['state'],
        aggregates: [],
        opening_info: [{ value: 'draft', folded: false }],
        unfold_read_specification: specification,
      },
    }),
  ).toMatchObject({ groups: [{ __records: [second] }] });
});

test('save sorts the uncommitted relation and expands the newly created line', async () => {
  expect(
    await callModel(
      fixture().prisma,
      {
        model,
        method: 'web_save',
        args: [[20], { order_line: [[0, 0, { name: 'New', price_unit: 7 }]] }],
        kwargs: { specification: { ...specification, amount_total: {} } },
      },
      sessionUser,
    ),
  ).toEqual([
    { id: 20, amount_total: 207, order_line: [{ id: 100, name: 'New' }, { id: 22 }, { id: 21 }] },
  ]);
});

test.each([
  { order: 'id', limit: 2, error: 'invalid stored sales' },
  { order: 'name', limit: 1, error: 'order_line: order ' },
  { order: 'id', limit: -1, error: 'order_line: limit ' },
])(
  'late save rejection restores header, creation, edit, deletion, move and totals %j',
  async ({ order, limit, error }) => {
    const db = fixture();
    const before = structuredClone(db.state);
    await expect(
      callModel(
        db.prisma,
        {
          model,
          method: 'web_save',
          args: [
            [10],
            {
              name: 'Rollback',
              order_line: [
                [0, 0, { name: 'Created', price_unit: 8 }],
                [1, 13, { price_unit: 4 }],
                [2, 14, 0],
                [1, 13, { order_id: 30 }],
              ],
            },
          ],
          kwargs: { specification: { amount_total: {}, order_line: { fields, order, limit } } },
        },
        sessionUser,
      ),
    ).rejects.toThrow(error);
    expect(db.state).toEqual(before);
  },
);
