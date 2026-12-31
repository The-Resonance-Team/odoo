import { expect, test } from 'bun:test';
import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';
const model = 'sale.order.line';
const fields = ['invoice_lines'];
const link = (id: bigint, moveType = 'out_invoice', state = 'draft') => ({
  invoiceLine: { id, move: { id: 900n, moveType, state, companyId: 99n } },
});
function fixture() {
  return writePrisma({
    saleOrder: [orderRow(), orderRow({ id: 20n, state: 'cancel' })],
    saleOrderLine: [
      lineRow(11n, 10n, { saleOrderLineInvoices: [link(92n), link(91n), link(93n)] }),
      lineRow(12n, 10n),
      lineRow(21n, 20n, { saleOrderLineInvoices: [link(94n, 'in_refund', 'cancel')] }),
    ],
  });
}
function read(db = fixture(), ids = [11, 12, 21, 999], selected: string[] | undefined = fields) {
  return callModel(db.prisma, { model, method: 'read', args: [ids, selected] });
}
function search(domain: unknown[], db = fixture(), target = model) {
  return callModel(db.prisma, {
    model: target,
    method: 'search_read',
    args: [domain, ['id']],
  });
}
function web(spec: Record<string, unknown>, parent = false, ids = [11], db = fixture()) {
  return callModel(db.prisma, {
    model: parent ? 'sale.order' : model,
    method: 'web_read',
    args: [ids],
    kwargs: { specification: spec },
  });
}
const rows = [
  { id: 11, invoice_lines: [92, 91, 93] },
  { id: 12, invoice_lines: [] },
  { id: 21, invoice_lines: [94] },
];
test('Wave 113 reads actual invoice lines, preserving multiple lines in the same move', async () => {
  expect(await read()).toEqual(rows);
  expect(await read(fixture(), [])).toEqual([]);
  expect(await callModel(fixture().prisma, { model, method: 'read', args: [[11]] })).toMatchObject([
    rows[0],
  ]);
});
test('stored readonly metadata is an intentional restriction, not Odoo readonly parity', async () => {
  expect(
    await callModel(fixture().prisma, { model, method: 'fields_get', args: [fields] }),
  ).toEqual({
    invoice_lines: {
      type: 'many2many',
      relation: 'account.move.line',
      string: 'Invoice Lines',
      readonly: true,
      store: true,
    },
  });
  expect(
    await callModel(fixture().prisma, {
      model,
      method: 'default_get',
      args: [fields],
      kwargs: { context: { default_invoice_lines: [999] } },
    }),
  ).toEqual({ invoice_lines: [] });
});
test.each(['draft', 'sent', 'sale', 'cancel'])('raw links on %s', async (state) => {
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
  const db = fixture();
  Object.assign(db.state.saleOrder[0]!, { state });
  Object.assign(db.state.saleOrderLine[0]!, {
    productId: null,
    displayType: 'line_note',
    isDownpayment: true,
    productUomQty: -1,
    qtyInvoiced: 0,
    saleOrderLineInvoices: links,
  });
  expect(await read(db, [11])).toEqual([
    { id: 11, invoice_lines: links.map((item) => Number(item.invoiceLine.id)) },
  ]);
});
test.each(['search_read', 'web_read', 'web_search_read'])(
  '%s ignores forged raw-field context',
  async (method) => {
    const result = await callModel(fixture().prisma, {
      model,
      method,
      args: [method === 'web_read' ? [11, 12, 21] : []],
      kwargs: {
        fields,
        specification: { invoice_lines: {} },
        order: 'id',
        context: {
          accrual_entry_date: '1900-01-01',
          invoice_lines: [999],
          allowed_company_ids: [],
          active_test: true,
          move_type: 'out_invoice',
          invoice_date: '1900-01-01',
        },
      },
    });
    expect(method === 'web_search_read' ? result : { records: result }).toMatchObject({
      records: rows,
    });
  },
);
test.each([
  {},
  { fields: {} },
  { fields: { id: {} } },
  { order: 'ID dEsC' },
  { order: 'id ASC', fields: {}, limit: 1 },
  { fields: {}, limit: 0 },
  { order: 'id', limit: 0 },
])('direct and nested projection %# retains full membership', async (config) => {
  const ids =
    'order' in config ? (config.order === 'ID dEsC' ? [93, 92, 91] : [91, 92, 93]) : [92, 91, 93];
  const expected = 'fields' in config ? ids.map((id) => ({ id })) : ids;
  expect(await web({ invoice_lines: config })).toEqual([{ id: 11, invoice_lines: expected }]);
  expect(
    await web(
      {
        invoice_ids: { fields: {} },
        invoice_count: {},
        order_line: { order: 'id', limit: 1, fields: { invoice_lines: config } },
      },
      true,
      [10],
    ),
  ).toEqual([
    {
      id: 10,
      invoice_ids: [{ id: 900 }],
      invoice_count: 1,
      order_line: [{ id: 11, invoice_lines: expected }, { id: 12 }],
    },
  ]);
});
test.each([
  { context: {} },
  { context: false },
  { fields: { name: {} } },
  { fields: false },
  { fields: { id: { fields: {} } } },
  ...[-1, 1.5, '1', false, null, Number.MAX_SAFE_INTEGER + 1].map((limit) => ({ limit })),
  ...['date desc', 'id, id', 'id sideways', '', false, null].map((order) => ({ order })),
])('invalid specification %# fails on direct and empty nested reads', async (config) => {
  await Promise.all(
    [[11], [10], [999], []].flatMap((ids) =>
      [false, true].map(async (nested) => {
        const spec = nested
          ? { order_line: { limit: 0, fields: { invoice_lines: config } } }
          : { invoice_lines: config };
        await expect(web(spec, nested, ids)).rejects.toMatchObject({
          status: 400,
          message: expect.stringContaining('invoice_lines'),
        });
      }),
    ),
  );
});
test.each([
  ['=', 93, [11]],
  ['!=', 93, [12, 21]],
  ['in', [91, 94], [11, 21]],
  ['not in', [91], [12, 21]],
  ['=', false, [12]],
  ['!=', false, [11, 21]],
  ['in', [], []],
  ['not in', [], [11, 12, 21]],
  ['in', [false], [12]],
  ['not in', [false], [11, 21]],
  ['in', [91, 91], [11]],
  ['in', [false, 93, 93], [11, 12]],
  ['not in', [94, false], [11]],
  ['in', [false, 999], [12]],
] as const)('full-set domain %s %j', async (operator, value, ids) => {
  expect(await search([['invoice_lines', operator, value]])).toEqual(ids.map((id) => ({ id })));
});
test('prefix domains, implicit conjunction and many2one remain intact', async () => {
  expect(await search(['|', ['invoice_lines', '=', 93], ['invoice_lines', '=', false]])).toEqual([
    { id: 11 },
    { id: 12 },
  ]);
  expect(await search(['!', ['invoice_lines', 'in', [false, 94]]])).toEqual([{ id: 11 }]);
  expect(
    await search(['&', ['order_id', '=', 10], ['invoice_lines', '!=', false], ['id', '!=', 21]]),
  ).toEqual([{ id: 11 }]);
});
test.each([
  ['like', '91'],
  ['>', 91],
  ['==', 91],
  ...[[91], '91', 0, -1, null, true, 1.5, 91n].map((value) => ['=', value] as const),
  ...[91, [null], ['91'], [Number.MAX_SAFE_INTEGER + 1], {}].map((value) => ['in', value] as const),
] as const)('invalid operands %#', async (operator, value) => {
  await Promise.all(
    [fixture(), writePrisma()].map(async (db) => {
      await expect(search([['invoice_lines', operator, value]], db)).rejects.toMatchObject({
        status: 400,
        message: expect.stringContaining('invoice_lines'),
      });
    }),
  );
});
test.each([0n, -1n, 9007199254740992n])('unsafe %s is lazy', async (id) => {
  const db = fixture();
  db.state.saleOrderLine[0]!.saleOrderLineInvoices = [link(id)];
  expect(await read(db, [11], ['name'])).toEqual([{ id: 11, name: 'Line 11' }]);
  await expect(read(db, [11])).rejects.toMatchObject({ status: 400 });
  expect(
    await web(
      { order_line: { order: 'id desc', limit: 1, fields: { invoice_lines: {} } } },
      true,
      [10],
      db,
    ),
  ).toEqual([{ id: 10, order_line: [{ id: 12, invoice_lines: [] }, { id: 11 }] }]);
});
test('one caller-scoped bounded query delegates SQL null ordering and selects identity only', async () => {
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
  expect(await read({ ...db, prisma }, [11, 12])).toEqual(rows.slice(0, 2));
  expect(queries).toHaveLength(1);
  expect(queries[0]).toMatchObject({
    where: { id: { in: [11n, 12n] } },
    select: {
      saleOrderLineInvoices: {
        select: { invoiceLine: { select: { id: true } } },
        orderBy: ['date', 'moveName', 'id'].map((field) => ({
          invoiceLine: { [field]: field === 'id' ? 'asc' : 'desc' },
        })),
      },
    },
  });
});
test('partial fixtures omit unrequested links; unrelated model domains and Wave 112 stay intact', async () => {
  const db = fixture();
  delete db.state.saleOrderLine[0]!.saleOrderLineInvoices;
  expect(await read(db, [11], ['name'])).toEqual([{ id: 11, name: 'Line 11' }]);
  expect(await search([['invoice_lines', 'in', [false, 93]]], db, 'sale.order')).toEqual([
    { id: 20 },
    { id: 10 },
  ]);
  await expect(search([['invoice_ids', 'in', [false, 900]]], db, 'sale.order')).rejects.toThrow(
    'mixed false and IDs',
  );
});
test.each(['create', 'write', 'web_save', 'copy'])('%s nested refusal', async (method) => {
  const db = fixture();
  const before = structuredClone(db.state);
  const operation = method === 'create' ? 0 : 1;
  const command = [operation, operation ? 11 : 0, { invoice_lines: [[6, 0, [999]]] }];
  const values = { ...header, order_line: [command] };
  await expect(
    callModel(
      db.prisma,
      { model: 'sale.order', method, args: method === 'create' ? [values] : [[10], values] },
      sessionUser,
    ),
  ).rejects.toThrow('invoice_lines');
  expect(db.state).toEqual(before);
});
test.each(['create', 'write', 'web_save', 'copy'])('%s direct refusal', async (method) => {
  const db = fixture();
  const before = structuredClone(db.state);
  const args = [[11], { invoice_lines: [[6, 0, [999]]] }];
  await expect(callModel(db.prisma, { model, method, args }, sessionUser)).rejects.toMatchObject({
    status: 400,
  });
  expect(db.state).toEqual(before);
});
