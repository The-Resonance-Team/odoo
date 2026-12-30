import { expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { readFixture, readFlags, readMethods } from './web.sale-editability.spec-support';
import { lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

const model = 'sale.order.line';
const specification = { qty_delivered_percent: {}, qty_overage: {}, qty_delivered_method: {} };
const fields = Object.keys(specification);
const forged = {
  qty_delivered_percent: 99,
  qty_overage: 99,
  qty_delivered_method: 'manual',
  invoice_policy: 'delivery',
  allowed_company_ids: [99],
};
function variant(type: string, policy: string | null) {
  return {
    id: 31n,
    template: {
      name: { en_US: 'Work' },
      type,
      productTemplateSale: policy === null ? null : { invoicePolicy: policy },
    },
  };
}
const product = variant('service', 'order');
const stored = {
  product,
  productId: 31n,
  productUomQty: '2.5',
  qtyDelivered: '3.75',
  qtyDeliveredMethod: 'custom',
};
const progress = { qty_delivered_percent: 1.5, qty_overage: 1.25, qty_delivered_method: 'custom' };
const empty = { qty_delivered_percent: 0, qty_overage: 0, qty_delivered_method: false };

test.each(readMethods)('%s reads delivery progress for different owners', async (method) => {
  const { prisma } = readFixture(
    { state: 'cancel', locked: true },
    { ...stored, isDownpayment: true, qtyInvoiced: 8 },
  );
  const line = { id: 11, ...progress };
  const other = { id: 21, ...empty };
  expect(await readFlags(prisma, method, fields)).toEqual(
    method.includes('search') ? [other, line] : [line, other],
  );
});

test('all fields retain names, editability and stored method despite context', async () => {
  const { prisma } = readFixture({ state: 'sale' }, stored);
  expect(
    await callModel(prisma, { model, method: 'read', args: [[11]], kwargs: { context: forged } }),
  ).toMatchObject([
    {
      id: 11,
      ...progress,
      order_id: [10, 'S00010'],
      product_id: [31, 'Work'],
      product_updatable: false,
    },
  ]);
});

test('delivery metadata includes addon choices and filters attributes', async () => {
  const { prisma } = readFixture();
  const selection = [
    ['manual', 'Manual'],
    ['analytic', 'Analytic From Expenses'],
    ['stock_move', 'Stock Moves'],
    ['milestones', 'Milestones'],
    ['timesheet', 'Timesheets'],
  ];
  const metadata = (attributes: string[]) =>
    callModel(prisma, { model, method: 'fields_get', args: [fields, attributes] });
  expect(await metadata(['type', 'string', 'readonly', 'selection'])).toEqual({
    qty_delivered_percent: { type: 'float', string: 'Delivered (%)', readonly: true },
    qty_overage: { type: 'float', string: 'Qty Overage', readonly: true },
    qty_delivered_method: {
      type: 'selection',
      string: 'Method to update delivered qty',
      readonly: true,
      selection,
    },
  });
  expect(await metadata(['readonly'])).toEqual(
    Object.fromEntries(fields.map((field) => [field, { readonly: true }])),
  );
});

test.each([
  [0, 7, 1, 7],
  [null, null, 1, 0],
  [false, '0.000000000001', 1, 1e-12],
  [-2, -1, 0.5, 1],
  [2, -3, -1.5, 0],
  [-2, 1, -0.5, 3],
  [4, false, 0, 0],
] as const)('ordered %s delivered %s', async (productUomQty, qtyDelivered, ratio, overage) => {
  const { prisma } = readFixture(
    {},
    { product, productUomQty, qtyDelivered, qtyDeliveredMethod: null },
  );
  expect(await readFlags(prisma, 'read', fields)).toContainEqual({
    id: 11,
    qty_delivered_percent: ratio,
    qty_overage: overage,
    qty_delivered_method: false,
  });
});

test.each([
  null,
  variant('consu', 'order'),
  variant('service', null),
  variant('service', 'delivery'),
  variant('service', 'other'),
])('ineligible product %# skips both quantities', async (item) => {
  const { prisma } = readFixture(
    {},
    { product: item, productUomQty: Symbol('unused'), qtyDelivered: true },
  );
  expect(await readFlags(prisma, 'read', ['qty_overage'])).toContainEqual({
    id: 11,
    qty_overage: 0,
  });
});

test.each(['manual', 'analytic', 'stock_move', 'milestones', 'timesheet', 'future', ''])(
  'stored method %s and zero denominator ignore invalid delivered',
  async (qtyDeliveredMethod) => {
    const { prisma } = readFixture(
      { state: 'invalid' },
      { product, qtyDeliveredMethod, productUomQty: 0, qtyDelivered: 'bad' },
    );
    expect(
      await readFlags(prisma, 'read', ['qty_delivered_method', 'qty_delivered_percent']),
    ).toContainEqual({
      id: 11,
      qty_delivered_method: qtyDeliveredMethod,
      qty_delivered_percent: 1,
    });
    await expect(readFlags(prisma, 'read', ['qty_overage'])).rejects.toMatchObject({ status: 400 });
  },
);

test.each(
  [undefined, true, [1], ' ', 'bad', Infinity, NaN].flatMap((value) =>
    ['productUomQty', 'qtyDelivered'].map((key) => [value, key] as const),
  ),
)('invalid quantity %# fails only selected computes', async (value, key) => {
  const { prisma } = readFixture({}, { ...stored, [key]: value });
  expect(await readFlags(prisma, 'read', ['qty_delivered_method'])).toContainEqual({
    id: 11,
    qty_delivered_method: 'custom',
  });
  await expect(readFlags(prisma, 'read', ['qty_delivered_percent'])).rejects.toMatchObject({
    status: 400,
  });
  await expect(readFlags(prisma, 'read', ['qty_overage'])).rejects.toMatchObject({ status: 400 });
});

test.each([
  [1e-300, 1e300, 'qty_delivered_percent', 'qty_overage', 1e300],
  [-1e308, 1e308, 'qty_overage', 'qty_delivered_percent', -1],
  [1e308, -1e308, 'qty_overage', 'qty_delivered_percent', -1],
] as const)(
  'reject overflow for %s and %s before clamping',
  async (productUomQty, qtyDelivered, bad, good, expected) => {
    const { prisma } = readFixture({}, { product, productUomQty, qtyDelivered });
    expect(await readFlags(prisma, 'read', [good])).toContainEqual({ id: 11, [good]: expected });
    await expect(readFlags(prisma, 'read', [bad])).rejects.toMatchObject({ status: 400 });
  },
);

test.each(['search_read', 'web_search_read'])('%s skips off-page quantities', async (method) => {
  const { prisma } = readFixture({}, { ...stored, qtyDelivered: 'bad' });
  const result = await callModel(prisma, {
    model,
    method,
    args: [[]],
    kwargs: { limit: 1, ...(method === 'search_read' ? { fields } : { specification }) },
  });
  const records = [{ id: 21, ...empty }];
  if (method === 'search_read') expect(result).toEqual(records);
  else expect(result).toMatchObject({ records });
});

test.each(['web_read', 'web_search_read'])(
  '%s expands only the first line per owner',
  async (method) => {
    const { prisma } = writePrisma({
      saleOrder: [orderRow(), orderRow({ id: 20n })],
      saleOrderLine: [
        lineRow(11n, 10n, stored),
        lineRow(12n, 10n, { ...stored, qtyDelivered: 'bad' }),
        lineRow(21n, 20n),
      ],
    });
    const result = await callModel(prisma, {
      model: 'sale.order',
      method,
      args: [method === 'web_read' ? [10, 20] : []],
      kwargs: {
        context: forged,
        order: 'id asc',
        specification: { order_line: { limit: 1, fields: specification } },
      },
    });
    const records = [
      { id: 10, order_line: [{ id: 11, ...progress }, { id: 12 }] },
      { id: 20, order_line: [{ id: 21, ...empty }] },
    ];
    if (method === 'web_read') expect(result).toEqual(records);
    else expect(result).toMatchObject({ records });
  },
);

function save(db: ReturnType<typeof writePrisma>, commands: unknown[]) {
  return callModel(
    db.prisma,
    {
      model: 'sale.order',
      method: 'web_save',
      args: [[10], { name: 'Changed', order_line: commands }],
      kwargs: { context: forged, specification: { order_line: { fields: specification } } },
    },
    sessionUser,
  );
}

test('save response uses changed product and ordered quantity with the stored method', async () => {
  const db = writePrisma({
    products: new Map([[product.id, product]]),
    saleOrder: [orderRow()],
    saleOrderLine: [lineRow(11n, 10n, { qtyDelivered: 3.75, qtyDeliveredMethod: 'custom' })],
  });
  expect(await save(db, [[1, 11, { product_id: 31, product_uom_qty: 2.5 }]])).toEqual([
    { id: 10, order_line: [{ id: 11, ...progress }] },
  ]);
});

test('late response failure rolls back the header, lines and totals', async () => {
  const db = writePrisma({
    saleOrder: [orderRow()],
    saleOrderLine: [lineRow(11n, 10n, { qtyDelivered: 'bad' })],
  });
  const before = structuredClone(db.state);
  await expect(save(db, [[0, 0, { name: 'New', price_unit: 7 }]])).rejects.toThrow(
    'invalid stored sales quantity',
  );
  expect(db.state).toEqual(before);
});

test.each(fields)('%s refuses direct writes and parent CREATE and UPDATE', async (field) => {
  const db = writePrisma({ saleOrder: [orderRow()], saleOrderLine: [lineRow(11n, 10n)] });
  const before = structuredClone(db.state);
  const values = { name: 'Changed', [field]: field === 'qty_delivered_method' ? 'manual' : 5 };
  await Promise.all(
    ['create', 'write', 'web_save'].map(async (method) => {
      await expect(
        callModel(
          db.prisma,
          { model, method, args: method === 'create' ? [values] : [[11], values] },
          sessionUser,
        ),
      ).rejects.toThrow('sale.order.line is read-only');
    }),
  );
  await expect(save(db, [[0, 0, values]])).rejects.toThrow(field);
  await expect(save(db, [[1, 11, values]])).rejects.toThrow(field);
  expect(db.state).toEqual(before);
});
