import { expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

const model = 'sale.order';
const specification = { has_overages: {}, invoice_overages: {} };
const fields = Object.keys(specification);
const context = {
  has_overages: false,
  invoice_overages: true,
  invoice_policy: 'delivery',
  qty_delivered: 0,
};
const service = {
  id: 31n,
  template: { type: 'service', productTemplateSale: { invoicePolicy: 'order' } },
};
const over = { productId: 31n, productUomQty: '2.5', qtyDelivered: '2.75' };
type Row = Record<string, unknown>;
function fixture(lines: Row[], orders = [orderRow()]) {
  return writePrisma({
    products: new Map([[31n, service]]),
    saleOrder: orders,
    saleOrderLine: lines,
  });
}
type Db = ReturnType<typeof fixture>;
function read(db: Db, selected = fields, ids = [10]) {
  return callModel(db.prisma, {
    model,
    method: 'read',
    args: [ids, selected],
    kwargs: { context },
  });
}

test('order overage metadata is read-only', async () => {
  expect(
    await callModel(fixture([]).prisma, {
      model,
      method: 'fields_get',
      args: [fields, ['type', 'string', 'readonly']],
    }),
  ).toEqual({
    has_overages: { type: 'boolean', string: 'Has Overages', readonly: true },
    invoice_overages: { type: 'boolean', string: 'Invoice Overages', readonly: true },
  });
});

const positive = { id: 10, has_overages: true, invoice_overages: false };
const empty = { id: 20, has_overages: false, invoice_overages: true };
function owners() {
  return fixture(
    [
      lineRow(12n, 10n, { sequence: 1 }),
      lineRow(11n, 10n, { ...over, qtyInvoiced: 'bad', isDownpayment: true }),
      lineRow(13n, 10n, { sequence: 1 }),
    ],
    [orderRow({ state: 'cancel', locked: true }), orderRow({ id: 20n, invoiceOverages: true })],
  );
}

test('all fields and raw ids retain sequence and membership; empty owner opts in independently', async () => {
  const db = owners();
  expect(
    await callModel(db.prisma, { model, method: 'read', args: [[10, 20]], kwargs: { context } }),
  ).toMatchObject([
    { ...positive, order_line: [12, 13, 11] },
    { ...empty, order_line: [] },
  ]);
  expect(await read(db, [...fields, 'order_line'], [20, 10])).toEqual([
    { ...empty, order_line: [] },
    { ...positive, order_line: [12, 13, 11] },
  ]);
});

test.each(['web_read', 'web_search_read'])(
  '%s includes overage beyond reordered detail limit',
  async (method) => {
    const result = await callModel(owners().prisma, {
      model,
      method,
      args: [method === 'web_read' ? [10, 20] : []],
      kwargs: {
        context,
        order: 'id asc',
        specification: {
          ...specification,
          order_line: { order: 'id desc', limit: 1, fields: { qty_overage: {} } },
        },
      },
    });
    const records = [
      { ...positive, order_line: [{ id: 13, qty_overage: 0 }, { id: 12 }, { id: 11 }] },
      { ...empty, order_line: [] },
    ];
    if (method === 'web_read') expect(result).toEqual(records);
    else expect(result).toMatchObject({ records });
  },
);

test.each([
  [2, 2, false],
  [-2, -1, true],
  [2, -3, false],
  [0, 0.001, true],
  [null, false, false],
] as const)('ordered %s delivered %s', async (productUomQty, qtyDelivered, expected) => {
  const db = fixture(
    [lineRow(11n, 10n, { ...over, productUomQty, qtyDelivered })],
    [orderRow({ invoiceOverages: false })],
  );
  expect(await read(db)).toEqual([{ ...positive, has_overages: expected }]);
});

test('missing and excluded products skip invalid quantities', async () => {
  const db = fixture(
    [
      null,
      { template: { type: 'consu', productTemplateSale: { invoicePolicy: 'order' } } },
      { template: { type: 'service', productTemplateSale: null } },
      { template: { type: 'service', productTemplateSale: { invoicePolicy: 'delivery' } } },
    ].map((product, i) =>
      lineRow(BigInt(i + 11), 10n, { product, qtyDelivered: true, productUomQty: 'bad' }),
    ),
  );
  expect(await read(db)).toEqual([{ ...positive, has_overages: false }]);
});

test.each([undefined, 1, 'false', {}])(
  'bad stored flag %# fails only on selection',
  async (invoiceOverages) => {
    const db = fixture([lineRow(11n, 10n, over)], [orderRow({ invoiceOverages })]);
    expect(await read(db, ['has_overages'])).toEqual([{ id: 10, has_overages: true }]);
    await expect(read(db, ['invoice_overages'])).rejects.toMatchObject({ status: 400 });
  },
);

test.each([
  ['bad', 1],
  [1, true],
  [1e308, -1e308],
  [-1e308, 1e308],
] as const)('lazy invalid difference %#', async (productUomQty, qtyDelivered) => {
  const bad = lineRow(12n, 10n, { ...over, productUomQty, qtyDelivered });
  const db = fixture([bad]);
  expect(await read(db, ['invoice_overages'])).toEqual([{ id: 10, invoice_overages: false }]);
  expect(await read(db, ['order_line'])).toEqual([{ id: 10, order_line: [12] }]);
  await expect(read(db, ['has_overages'])).rejects.toMatchObject({ status: 400 });
  expect(await read(fixture([bad, lineRow(11n, 10n, over)]))).toEqual([positive]);
});

test.each(['search_read', 'web_search_read'])(
  '%s skips malformed off-page order',
  async (method) => {
    const db = fixture(
      [lineRow(11n, 10n, { ...over, qtyDelivered: true })],
      [orderRow({ invoiceOverages: 0 }), orderRow({ id: 20n, invoiceOverages: true })],
    );
    const result = await callModel(db.prisma, {
      model,
      method,
      args: [[]],
      kwargs: {
        order: 'id desc',
        limit: 1,
        ...(method === 'search_read' ? { fields } : { specification }),
      },
    });
    if (method === 'search_read') expect(result).toEqual([empty]);
    else expect(result).toMatchObject({ records: [empty] });
  },
);

function save(db: Db, command: unknown[]) {
  return callModel(
    db.prisma,
    {
      model,
      method: 'web_save',
      args: [[10], { name: 'Changed', order_line: [command] }],
      kwargs: { specification, context },
    },
    sessionUser,
  );
}

test('save sees new product, ordered quantity and deletion inside the transaction', async () => {
  const db = fixture([lineRow(11n, 10n, { qtyDelivered: 3 })]);
  expect(await save(db, [1, 11, { product_id: 31 }])).toEqual([positive]);
  expect(await save(db, [1, 11, { product_uom_qty: 3 }])).toEqual([
    { ...positive, has_overages: false },
  ]);
  expect(await save(db, [1, 11, { product_uom_qty: 1 }])).toEqual([positive]);
  expect(await save(db, [2, 11, 0])).toEqual([{ ...positive, has_overages: false }]);
});

test('late overage projection failure rolls back header, lines and totals', async () => {
  const db = fixture([lineRow(11n, 10n, { ...over, qtyDelivered: 'bad' })]);
  const before = structuredClone(db.state);
  await expect(save(db, [0, 0, { name: 'New', price_unit: 7 }])).rejects.toThrow(
    'invalid stored sales quantity',
  );
  expect(db.state).toEqual(before);
});

test.each(fields)('%s refuses all header writes', async (field) => {
  const db = owners();
  const before = structuredClone(db.state);
  await Promise.all(
    ['create', 'write', 'web_save'].map(async (method) => {
      const values = { ...header, [field]: true };
      await expect(
        callModel(
          db.prisma,
          { model, method, args: method === 'create' ? [values] : [[10], values] },
          sessionUser,
        ),
      ).rejects.toThrow(field);
    }),
  );
  expect(db.state).toEqual(before);
});
