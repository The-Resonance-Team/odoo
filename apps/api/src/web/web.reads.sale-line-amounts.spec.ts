import { expect, test } from 'bun:test';
import { createRequire } from 'node:module';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

// Resolve the existing DB dependency at its public package entry, without a new dependency.
const { Prisma } = createRequire(import.meta.resolve('@odoo/pkg-db'))('@prisma/client') as {
  Prisma: { Decimal: new (value: string) => unknown };
};
const model = 'sale.order.line';
const fields = ['untaxed_amount_invoiced', 'untaxed_amount_to_invoice'];
const columns = ['untaxedAmountInvoiced', 'untaxedAmountToInvoice'];
const specification = Object.fromEntries(fields.map((field) => [field, {}]));
const context = {
  default_untaxed_amount_invoiced: 999,
  default_untaxed_amount_to_invoice: 888,
  untaxed_amount_invoiced: 777,
  untaxed_amount_to_invoice: 666,
  allowed_company_ids: [],
  force_company: 99,
  company_id: 99,
  accrual_entry_date: '1900-01-01',
  active_test: false,
};
function fixture(first: unknown = -1.125, second: unknown = 1000.000001) {
  return writePrisma({
    saleOrder: [orderRow(), orderRow({ id: 20n, companyId: 99n }), orderRow({ id: 30n })],
    saleOrderLine: [
      lineRow(11n, 10n, { untaxedAmountInvoiced: first, untaxedAmountToInvoice: second }),
      lineRow(12n, 10n, { untaxedAmountInvoiced: null, untaxedAmountToInvoice: 0 }),
      lineRow(21n, 20n, { untaxedAmountInvoiced: 1e-12, untaxedAmountToInvoice: -1e20 }),
    ],
  });
}
function read(db = fixture(), selected: string[] | undefined = fields, ids = [11]) {
  return call('read', [ids, selected], { context }, db);
}
function web(
  db = fixture(),
  config: Record<string, unknown> = { fields: specification },
  ids = [10],
) {
  return call(
    'web_read',
    [ids],
    { context, specification: { order_line: config } },
    db,
    'sale.order',
  );
}
function call(
  method: string,
  args: unknown[],
  kwargs = {},
  db = fixture(),
  target = model,
  user?: bigint,
) {
  return callModel(db.prisma, { model: target, method, args, kwargs }, user);
}
const row = { id: 11, untaxed_amount_invoiced: -1.125, untaxed_amount_to_invoice: 1000.000001 };
const zero = { id: 12, untaxed_amount_invoiced: 0, untaxed_amount_to_invoice: 0 };
const parent = (order_line: unknown[], id = 10) => ({ id, order_line });

test('Wave 114 reads stored untaxed invoicing amounts, not prices or quantities', async () => {
  expect(await read()).toEqual([row]);
  expect(await read(fixture(), fields, [999])).toEqual([]);
  expect(await read(fixture(), fields, [])).toEqual([]);
});
test('stored computed Monetary metadata and generic defaults', async () => {
  const db = fixture();
  const labels = ['Untaxed Invoiced Amount', 'Untaxed Amount To Invoice'];
  expect(await call('fields_get', [fields])).toEqual(
    Object.fromEntries(
      fields.map((field, index) => [
        field,
        { type: 'monetary', string: labels[index], readonly: true, store: true },
      ]),
    ),
  );
  expect(await call('fields_get', [fields, ['store', 'readonly']])).toEqual(
    Object.fromEntries(fields.map((field) => [field, { readonly: true, store: true }])),
  );
  expect(await call('default_get', [fields], { context }, db)).toEqual(
    Object.fromEntries(fields.map((field) => [field, 0])),
  );
});
test.each([null, 0, -0, -1.125, 1e-12, -1e20, '9007199254740993.125', '0.00000000000001'])(
  'stored %s is unrounded and field-local',
  async (value) => {
    await Promise.all(
      fields.map(async (field, index) => {
        const db = fixture(value, value);
        db.state.saleOrderLine[0]![columns[1 - index]!] = undefined;
        expect(await read(db, [field])).toEqual([
          { id: 11, [field]: value === null ? 0 : Number(value) },
        ]);
      }),
    );
  },
);
test.each(['-1.125', '9007199254740993.125', '1e-28'])(
  'real Decimal %s converts to binary number',
  async (text) => {
    const decimal = new Prisma.Decimal(text);
    expect(await read(fixture(decimal, decimal))).toEqual([
      { id: 11, ...Object.fromEntries(fields.map((field) => [field, Number(text)])) },
    ]);
  },
);
test.each(['read', 'search_read', 'web_read', 'web_search_read'])(
  '%s ignores forged context and stale inputs',
  async (method) => {
    const db = fixture();
    Object.assign(db.state.saleOrderLine[0]!, {
      qtyInvoiced: 900,
      qtyToInvoice: 0,
      productUomQty: 600,
      priceUnit: 999,
      displayType: 'line_note',
      isDownpayment: true,
      productId: null,
      saleOrderLineInvoices: [],
    });
    const result = await call(
      method,
      [method.includes('search') ? [['id', '=', 11]] : [11]],
      { context, fields, specification },
      db,
    );
    expect(result).toEqual(method === 'web_search_read' ? { length: 1, records: [row] } : [row]);
  },
);
test.each(['read', 'search_read'])('%s defaults include both amounts', async (method) => {
  const result = await call(method, [method === 'read' ? [11] : []]);
  expect(JSON.parse(JSON.stringify(result))).toContainEqual(expect.objectContaining(row));
});
test.each(['web_read', 'web_search_read'])('%s still requires specification', async (method) => {
  await expect(call(method, [[11]])).rejects.toMatchObject({
    status: 400,
    message: 'specification is required',
  });
});
test.each(fields)('numeric scalar domains use stored %s', async (field) => {
  await Promise.all(
    (
      [
        ['<', 0, field === fields[0] ? [11] : [21]],
        ['=', 0, [12]],
        ['>=', 0, field === fields[0] ? [12, 21] : [11, 12]],
        ['in', [0], [12]],
        ['!=', 0, [11, 21]],
      ] as const
    ).map(async ([operator, value, ids]) => {
      expect(
        await call('search_read', [[[field, operator, value]], ['id']], { order: 'id', context }),
      ).toEqual(ids.map((id) => ({ id })));
    }),
  );
});
test('parent ordering, limits, empty/missing parents and raw ids retain their semantics', async () => {
  expect(
    await web(
      fixture(),
      { fields: specification, order: 'sequence desc, id DESC', limit: 1 },
      [30, 10, 999, 20],
    ),
  ).toEqual([
    { id: 30, order_line: [] },
    parent([zero, { id: 11 }]),
    {
      id: 20,
      order_line: [{ id: 21, untaxed_amount_invoiced: 1e-12, untaxed_amount_to_invoice: -1e20 }],
    },
  ]);
  expect(await web()).toEqual([parent([row, zero])]);
  expect(await web(fixture(), {})).toEqual([parent([11, 12])]);
  expect(await web(fixture(), { fields: specification, limit: 0 })).toEqual([
    parent([{ id: 11 }, { id: 12 }]),
  ]);
});
test('one caller-scoped bounded batch selects stored columns without accounting contents', async () => {
  const db = fixture();
  const queries: unknown[] = [];
  const original = db.prisma.client.saleOrderLine.findMany.bind(db.prisma.client.saleOrderLine);
  const prisma = prismaWith({
    saleOrderLine: {
      findMany: async (args: Parameters<typeof original>[0]) => {
        queries.push(args);
        return original(args);
      },
    },
  });
  expect(await read({ ...db, prisma }, fields, [11, 12])).toHaveLength(2);
  expect(queries).toHaveLength(1);
  expect(queries[0]).toMatchObject({
    where: { id: { in: [11n, 12n] } },
    select: {
      untaxedAmountInvoiced: true,
      untaxedAmountToInvoice: true,
      saleOrderLineInvoices: { select: { invoiceLine: { select: { id: true } } } },
    },
  });
  expect((queries[0] as { select: object }).select).not.toHaveProperty('accountMove');
});
test.each([
  undefined,
  false,
  true,
  '',
  ' ',
  'bad',
  'NaN',
  'Infinity',
  NaN,
  Infinity,
  -Infinity,
  [],
  {},
  1n,
  new Date(0),
  new Prisma.Decimal('NaN'),
  new Prisma.Decimal('Infinity'),
])('malformed value %# fails only when requested', async (value) => {
  await Promise.all(
    fields.map(async (field, index) => {
      const db = fixture();
      db.state.saleOrderLine[0]![columns[index]!] = value;
      await expect(read(db, [field])).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining(field),
      });
      expect(await read(db, [fields[1 - index]!])).toEqual([
        { id: 11, [fields[1 - index]!]: row[fields[1 - index] as keyof typeof row] },
      ]);
      expect(await read(db, ['name'])).toEqual([{ id: 11, name: 'Line 11' }]);
      expect(await web(db, { fields: specification, order: 'id desc', limit: 1 })).toEqual([
        parent([zero, { id: 11 }]),
      ]);
      expect(await web(db, { fields: specification, limit: 0 })).toEqual([
        parent([{ id: 11 }, { id: 12 }]),
      ]);
    }),
  );
});
test.each(
  fields.flatMap((field) =>
    ['create', 'write', 'web_save', 'copy'].flatMap((method) =>
      ['direct', 'header', 'create-line', 'update-line'].map(
        (target) => [field, method, target] as const,
      ),
    ),
  ),
)('%s rejects %s via %s without mutation', async (field, method, target) => {
  const db = fixture();
  const before = structuredClone(db.state);
  const values =
    target === 'direct' || target === 'header'
      ? { [field]: 1 }
      : {
          ...header,
          order_line: [
            [1, 12, { name: 'earlier' }],
            [target === 'create-line' ? 0 : 1, target === 'create-line' ? 0 : 11, { [field]: 1 }],
          ],
        };
  const args = method === 'create' ? [values] : [[target === 'direct' ? 11 : 10], values];
  const kwargs = { specification: { order_line: { fields: specification } }, context };
  await expect(
    call(method, args, kwargs, db, target === 'direct' ? model : 'sale.order', sessionUser),
  ).rejects.toMatchObject({ status: 400 });
  expect(db.state).toEqual(before);
});
test.each([{ note: 'updated' }, { order_line: [[1, 11, { price_unit: 5, product_uom_qty: 3 }]] }])(
  'allowed edit %# preserves stored amounts in save response',
  async (values) => {
    const db = fixture();
    const snapshot = () =>
      db.state.saleOrderLine.map((line) => columns.map((column) => line[column]));
    const before = snapshot();

    expect(
      await call(
        'web_save',
        [[10], values],
        {
          specification: { order_line: { fields: specification, order: 'id', limit: 1 } },
          context,
        },
        db,
        'sale.order',
        sessionUser,
      ),
    ).toEqual([parent([row, { id: 12 }])]);
    expect(snapshot()).toEqual(before);
    expect(db.state.saleOrderLine[0]!.priceSubtotal).toBe('note' in values ? 100 : 15);
  },
);
