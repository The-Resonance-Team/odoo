import { expect, test } from 'bun:test';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';
const model = 'sale.order';
const fields = ['invoice_ids', 'invoice_count'];
const specification = { invoice_ids: {}, invoice_count: {} };
const link = (id: bigint, moveType = 'out_invoice', state = 'draft') => ({
  invoiceLine: { move: { id, moveType, state } },
});
function fixture() {
  return writePrisma({
    saleOrder: [orderRow(), orderRow({ id: 20n, state: 'cancel' }), orderRow({ id: 30n })],
    saleOrderLine: [
      lineRow(12n, 10n, { saleOrderLineInvoices: [link(91n), link(93n)] }),
      lineRow(11n, 10n, { sequence: 1, saleOrderLineInvoices: [link(92n), link(91n)] }),
      lineRow(13n, 10n),
      lineRow(21n, 20n, {
        displayType: 'line_note',
        productId: null,
        saleOrderLineInvoices: [link(94n, 'out_refund', 'cancel'), link(92n)],
      }),
    ],
  });
}
const positive = { id: 10, invoice_ids: [92, 91, 93], invoice_count: 3 };
const second = { id: 20, invoice_ids: [94, 92], invoice_count: 2 };
const empty = { id: 30, invoice_ids: [], invoice_count: 0 };
function read(db = fixture(), ids = [10], selected = fields) {
  return callModel(db.prisma, { model, method: 'read', args: [ids, selected] });
}
function search(domain: unknown[], db = fixture()) {
  return callModel(db.prisma, {
    model,
    method: 'search_read',
    args: [domain, ['id']],
    kwargs: { order: 'id asc' },
  });
}
test('read returns ordered distinct linked moves, not quantities, names or order status', async () => {
  expect(await read(fixture(), [10, 20, 30, 999])).toEqual([positive, second, empty]);
  expect(await callModel(fixture().prisma, { model, method: 'read', args: [[10]] })).toMatchObject([
    positive,
  ]);
});
test('field metadata is readonly and non-stored; ordinary selection includes both fields', async () => {
  expect(
    await callModel(fixture().prisma, { model, method: 'fields_get', args: [fields] }),
  ).toEqual({
    invoice_count: { type: 'integer', string: 'Invoice Count', readonly: true, store: false },
    invoice_ids: {
      type: 'many2many',
      string: 'Invoices',
      relation: 'account.move',
      readonly: true,
      store: false,
    },
  });
});
test.each(['draft', 'sent', 'sale', 'cancel'])(
  'all move types and states on %s orders',
  async (state) => {
    const types = [
      'out_invoice',
      'out_refund',
      'out_receipt',
      'entry',
      'in_invoice',
      'in_refund',
      'in_receipt',
    ];
    const links = types.flatMap((type, index) =>
      ['draft', 'posted', 'cancel'].map((moveState, offset) =>
        link(BigInt(100 + index * 3 + offset), type, moveState),
      ),
    );
    const db = writePrisma({
      saleOrder: [orderRow({ state })],
      saleOrderLine: [
        lineRow(11n, 10n, {
          displayType: 'line_section',
          productId: null,
          qtyInvoiced: 'bad',
          saleOrderLineInvoices: links,
        }),
      ],
    });
    expect(await read(db)).toEqual([
      { id: 10, invoice_ids: [100, 101, 102, 103, 104, 105, 106, 107, 108], invoice_count: 9 },
    ]);
  },
);
test.each(['web_read', 'web_search_read', 'search_read'])(
  '%s ignores forged invoice context',
  async (method) => {
    const result = await callModel(fixture().prisma, {
      model,
      method,
      args: [method === 'web_read' ? [10, 20, 30] : []],
      kwargs: {
        fields,
        specification,
        order: 'id asc',
        context: {
          invoice_ids: [999],
          invoice_count: 99,
          allowed_company_ids: [],
          active_test: true,
          move_type: 'in_invoice',
        },
      },
    });
    expect(method === 'web_search_read' ? result : { records: result }).toMatchObject({
      records: [positive, second, empty],
    });
  },
);
test.each([
  {},
  { fields: {} },
  { fields: { id: {} } },
  { order: 'ID dEsC' },
  { fields: { id: {} }, order: 'id asc', limit: 1 },
  { fields: {}, limit: 0 },
])(
  'invoice presentation %# keeps full membership and count alongside limited order lines',
  async (config) => {
    const nested = 'fields' in config;
    const ids =
      'order' in config ? (config.order === 'id asc' ? [91, 92, 93] : [93, 92, 91]) : [92, 91, 93];
    expect(
      await callModel(fixture().prisma, {
        model,
        method: 'web_read',
        args: [[10]],
        kwargs: {
          specification: {
            invoice_count: {},
            invoice_ids: config,
            order_line: { order: 'id desc', fields: { name: {} }, limit: 1 },
          },
        },
      }),
    ).toEqual([
      {
        id: 10,
        invoice_count: 3,
        invoice_ids: nested ? ids.map((id) => ({ id })) : ids,
        order_line: [{ id: 13, name: 'Line 13' }, { id: 12 }, { id: 11 }],
      },
    ]);
  },
);
test.each([
  { context: {} },
  { context: false },
  { fields: { name: {} } },
  { fields: false },
  { fields: { id: { fields: {} } } },
  ...[-1, 1.5, '1', false, null, Number.MAX_SAFE_INTEGER + 1].map((limit) => ({ limit })),
  ...['name desc', 'id, id', 'id sideways', '', false, null].map((order) => ({ order })),
])('invalid invoice specification %# is a 400 even for no orders', async (config) => {
  await Promise.all(
    [[10], [999], []].map(async (ids) => {
      await expect(
        callModel(fixture().prisma, {
          model,
          method: 'web_read',
          args: [ids],
          kwargs: { specification: { invoice_ids: config } },
        }),
      ).rejects.toMatchObject({ status: 400, message: expect.stringContaining('invoice_ids') });
    }),
  );
});
test.each([
  ['=', 93, [10]],
  ['!=', 93, [20, 30]],
  ['in', [93, 94], [10, 20]],
  ['not in', [92], [30]],
  ['=', false, [30]],
  ['!=', false, [10, 20]],
  ['in', [], []],
  ['not in', [], [10, 20, 30]],
  ['in', [false], [30]],
  ['not in', [false], [10, 20]],
  ['in', [91], [10]],
  ['!=', 999, [10, 20, 30]],
] as const)('set domain %s %j', async (operator, value, ids) => {
  expect(await search([['invoice_ids', operator, value]])).toEqual(ids.map((id) => ({ id })));
});
test('prefix, implicit conjunction and many2one comparisons remain intact', async () => {
  expect(await search(['|', ['invoice_ids', '=', 93], ['invoice_ids', '=', false]])).toEqual([
    { id: 10 },
    { id: 30 },
  ]);
  expect(await search(['!', ['invoice_ids', 'in', [92]]])).toEqual([{ id: 30 }]);
  expect(
    await search(['&', ['partner_id', '=', 5], ['invoice_ids', '!=', false], ['id', '!=', 20]]),
  ).toEqual([{ id: 10 }]);
});
test.each([
  ['in', [false, 92]],
  ['not in', [92, false]],
  ['like', '92'],
  ['>', 91],
  ['=', [91]],
  ['in', [0]],
  ['=', '91'],
  ['in', [null]],
  ['in', [Number.MAX_SAFE_INTEGER + 1]],
])('invalid sale-only domains %# fail on populated and empty searches', async (term) => {
  await Promise.all(
    [fixture(), writePrisma()].map(async (db) => {
      await expect(search([['invoice_ids', ...term]], db)).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining('invoice_ids'),
      });
    }),
  );
});
test('the special domain handling does not affect other models', async () => {
  expect(
    await callModel(writePrisma().prisma, {
      model: 'sale.order.line',
      method: 'search_read',
      args: [[['invoice_ids', 'in', [false, 92]]], ['id']],
    }),
  ).toEqual([]);
});
test.each([0n, -1n, 9007199254740992n])(
  'unsafe move id %s fails only on invoice access',
  async (id) => {
    const db = writePrisma({
      saleOrder: [orderRow()],
      saleOrderLine: [lineRow(11n, 10n, { saleOrderLineInvoices: [link(id)] })],
    });
    expect(await read(db, [10], ['name'])).toEqual([{ id: 10, name: 'S00010' }]);
    await Promise.all(
      fields.map((field) => expect(read(db, [10], [field])).rejects.toMatchObject({ status: 400 })),
    );
  },
);
test.each(fields)(
  '%s refuses create, write, save and copy defaults without mutation',
  async (field) => {
    const db = fixture();
    const before = structuredClone(db.state);
    await Promise.all(
      ['create', 'write', 'web_save', 'copy'].map(async (method) => {
        const values = { ...header, [field]: field === 'invoice_ids' ? [[6, 0, [999]]] : 99 };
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
  },
);
test('copy does not carry computed invoice links; anonymous mutation still fails', async () => {
  const db = fixture();
  const id = await callModel(
    db.prisma,
    { model, method: 'copy', args: [[10], { name: 'Copy' }] },
    sessionUser,
  );
  expect(await read(writePrisma(db.state), [Number(id)])).toEqual([
    { id: Number(id), invoice_ids: [], invoice_count: 0 },
  ]);
  await expect(
    callModel(db.prisma, { model, method: 'write', args: [[10], { name: 'No' }] }),
  ).rejects.toMatchObject({ status: 403 });
});
test('caller-scoped batch uses full sales lines and PostgreSQL AML ordering', async () => {
  const db = fixture();
  const queries: unknown[] = [];
  const original = db.prisma.client.saleOrder.findMany.bind(db.prisma.client.saleOrder);
  const prisma = prismaWith({
    saleOrder: {
      findMany: async (args: Parameters<typeof original>[0]) => {
        queries.push(args);
        return original(args);
      },
    },
  });
  await callModel(prisma, { model, method: 'read', args: [[10, 20, 30], fields] });
  expect(queries).toHaveLength(1);
  const query = JSON.stringify(queries, (_, value) =>
    typeof value === 'bigint' ? String(value) : value,
  );
  expect(query).toContain('"orderBy":[{"sequence":"asc"},{"id":"asc"}]');
  expect(query).toContain(
    '"orderBy":[{"invoiceLine":{"date":"desc"}},{"invoiceLine":{"moveName":"desc"}},{"invoiceLine":{"id":"asc"}}]',
  );
});
