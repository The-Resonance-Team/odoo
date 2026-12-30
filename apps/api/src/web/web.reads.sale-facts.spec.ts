import { expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  flagNames,
  readFixture,
  readFlags,
  readMethods,
} from './web.sale-editability.spec-support';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

const model = 'sale.order.line';
const zero = { is_downpayment: false, qty_delivered: 0, qty_invoiced: 0 };
const fields = Object.keys(zero);
const specification = { is_downpayment: {}, qty_delivered: {}, qty_invoiced: {} };
const stored = { isDownpayment: true, qtyDelivered: '-1.125', qtyInvoiced: '0.000000000001' };
const facts = { is_downpayment: true, qty_delivered: -1.125, qty_invoiced: 1e-12 };

test('stored line metadata and attribute filtering', async () => {
  const { prisma } = readFixture();
  expect(await callModel(prisma, { model, method: 'fields_get', args: [fields] })).toMatchObject({
    is_downpayment: { type: 'boolean', string: 'Is a down payment', readonly: true },
    qty_delivered: { type: 'float', string: 'Delivery Quantity', readonly: true },
    qty_invoiced: { type: 'float', string: 'Invoiced Quantity', readonly: true },
  });
  expect(
    await callModel(prisma, { model, method: 'fields_get', args: [fields, ['readonly']] }),
  ).toEqual(Object.fromEntries(fields.map((field) => [field, { readonly: true }])));
});

test.each(readMethods)(
  '%s preserves stored precision, flags, display lines and ordering',
  async (method) => {
    const { prisma } = readFixture({ state: 'sale' }, { ...stored, displayType: 'line_note' });
    const line = {
      id: 11,
      ...facts,
      display_type: 'line_note',
      product_updatable: false,
      product_uom_readonly: true,
    };
    const other = {
      id: 21,
      ...zero,
      display_type: false,
      product_updatable: true,
      product_uom_readonly: false,
    };
    expect(await readFlags(prisma, method, [...fields, ...flagNames, 'display_type'])).toEqual(
      method.includes('search') ? [other, line] : [line, other],
    );
    const stale = readFixture(
      {},
      {
        qtyDelivered: false,
        qtyInvoiced: null,
        saleOrderLineInvoices: [{ accountMoveLineId: 90n }],
      },
    );
    expect(await readFlags(stale.prisma, method, fields)).toContainEqual({ id: 11, ...zero });
  },
);

test('all fields include stored facts; unknown fields still fail', async () => {
  const { prisma } = readFixture({}, stored);
  const result = await callModel(prisma, {
    model,
    method: 'read',
    args: [[11]],
    kwargs: { context: zero },
  });
  expect(JSON.parse(JSON.stringify(result))).toMatchObject([{ id: 11, ...facts }]);
  await expect(readFlags(prisma, 'read', ['qty_delivered_unknown'])).rejects.toThrow(
    'qty_delivered_unknown',
  );
});

test.each(readMethods)('%s validates only the requested fact', async (method) => {
  const corrupt = { isDownpayment: 'yes', qtyDelivered: Infinity, qtyInvoiced: true };
  const cases = [
    ['is_downpayment', 'isDownpayment'],
    ['qty_delivered', 'qtyDelivered'],
    ['qty_invoiced', 'qtyInvoiced'],
  ] as const;
  await Promise.all(
    cases.map(async ([field, key]) => {
      const { prisma } = readFixture(
        { state: 'invalid', locked: 1 },
        { ...corrupt, [key]: stored[key] },
      );
      expect(await readFlags(prisma, method, [field])).toContainEqual({
        id: 11,
        [field]: facts[field],
      });
      await expect(readFlags(readFixture({}, corrupt).prisma, method, [field])).rejects.toThrow(
        'invalid stored sales',
      );
    }),
  );
});

test.each(['search_read', 'web_search_read'])('%s skips corrupt off-page data', async (method) => {
  const { prisma } = readFixture({}, { qtyDelivered: 'bad' });
  const result = await callModel(prisma, {
    model,
    method,
    args: [[]],
    kwargs: { limit: 1, ...(method === 'search_read' ? { fields } : { specification }) },
  });
  const records = [{ id: 21, ...zero }];
  if (method === 'search_read') expect(result).toEqual(records);
  else expect(result).toMatchObject({ records });
});

test.each(['web_read', 'web_search_read'])(
  '%s keeps trailing ids and ignores forged context',
  async (method) => {
    const { prisma } = writePrisma({
      saleOrder: [orderRow()],
      saleOrderLine: [lineRow(11n, 10n, { qtyDelivered: 'bad' }), lineRow(12n, 10n, stored)],
    });
    const result = await callModel(prisma, {
      model: 'sale.order',
      method,
      args: [method === 'web_read' ? [10] : []],
      kwargs: {
        context: zero,
        specification: { order_line: { order: 'id desc', limit: 1, fields: specification } },
      },
    });
    const records = [{ id: 10, order_line: [{ id: 12, ...facts }, { id: 11 }] }];
    if (method === 'web_read') expect(result).toEqual(records);
    else expect(result).toMatchObject({ records });
  },
);

function save(db: ReturnType<typeof writePrisma>, ids: number[], values: object) {
  return callModel(
    db.prisma,
    {
      model: 'sale.order',
      method: 'web_save',
      args: [ids, values],
      kwargs: { context: zero, specification: { order_line: { fields: specification } } },
    },
    sessionUser,
  );
}

test('web_save projects created and moved lines from the transaction', async () => {
  expect(
    await save(writePrisma(), [], { ...header, order_line: [[0, 0, { name: 'New' }]] }),
  ).toEqual([{ id: 100, order_line: [{ id: 101, ...zero }] }]);
  const db = writePrisma({
    saleOrder: [orderRow(), orderRow({ id: 20n })],
    saleOrderLine: [lineRow(11n, 10n, stored)],
  });
  expect(await save(db, [10, 20], { order_line: [[1, 11, { order_id: 20 }]] })).toEqual([
    { id: 10, order_line: [] },
    { id: 20, order_line: [{ id: 11, ...facts }] },
  ]);
});

test('late quantity failure restores header, creation, move and totals', async () => {
  const db = writePrisma({
    saleOrder: [orderRow(), orderRow({ id: 20n })],
    saleOrderLine: [lineRow(11n, 10n, { qtyInvoiced: 'bad' }), lineRow(12n, 10n)],
  });
  const before = structuredClone(db.state);
  await expect(
    save(db, [10], {
      name: 'Changed',
      order_line: [
        [0, 0, { name: 'New', price_unit: 7 }],
        [1, 12, { order_id: 20 }],
      ],
    }),
  ).rejects.toThrow('invalid stored sales quantity');
  expect(db.state).toEqual(before);
});

test.each(fields.flatMap((field) => [0, 1].map((op) => [field, op] as const)))(
  '%s cannot be forged by parent command %i',
  async (field, op) => {
    const db = writePrisma({ saleOrder: [orderRow()], saleOrderLine: [lineRow(11n, 10n)] });
    const before = structuredClone(db.state);
    const values = { name: 'Changed', [field]: field === 'is_downpayment' ? true : 4 };
    await expect(
      save(db, [10], { order_line: [[op, op === 0 ? 0 : 11, values]] }),
    ).rejects.toThrow();
    expect(db.state).toEqual(before);
  },
);

test.each(
  fields.flatMap((field) =>
    ['create', 'write', 'web_save', 'unlink', 'web_unlink'].map(
      (method) => [field, method] as const,
    ),
  ),
)('%s remains read-only for line %s', async (field, method) => {
  const { prisma } = readFixture();
  await expect(
    callModel(
      prisma,
      { model, method, args: [[11], { [field]: field === 'is_downpayment' ? true : 4 }] },
      sessionUser,
    ),
  ).rejects.toThrow('sale.order.line is read-only');
});
