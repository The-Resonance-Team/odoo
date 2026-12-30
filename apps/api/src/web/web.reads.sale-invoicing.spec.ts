import { expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { readFixture, readFlags, readMethods } from './web.sale-editability.spec-support';
import { lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

const model = 'sale.order.line';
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
const specification = { invoice_policy: {}, qty_to_invoice: {}, invoice_status: {} };
const fields = Object.keys(specification);
const forged = {
  default_company_id: 99,
  default_invoice_policy: 'custom',
  invoice_policy: 'custom',
  qty_to_invoice: 99,
  invoice_status: 'no',
};
const stored = { qtyToInvoice: '-1.125', invoiceStatus: 'upselling' };
const results = { qty_to_invoice: -1.125, invoice_status: 'upselling' };
const empty = { qty_to_invoice: 0, invoice_status: false, invoice_policy: false };
const company = { companySale: { saleInvoicePolicy: 'delivery' } };

test('line metadata has ordered selections and filtered attributes', async () => {
  const { prisma } = readFixture();
  const metadata = (names: string[], attributes: string[]) =>
    callModel(prisma, { model, method: 'fields_get', args: [names, attributes] });
  expect(
    await metadata([...fields, 'qty_invoiced_posted'], ['type', 'string', 'readonly', 'selection']),
  ).toEqual({
    invoice_policy: {
      type: 'selection',
      string: 'Invoicing Policy',
      readonly: true,
      selection: [
        ['order', 'Ordered quantities'],
        ['delivery', 'Delivered quantities'],
      ],
    },
    qty_to_invoice: { type: 'float', string: 'Quantity To Invoice', readonly: true },
    invoice_status: {
      type: 'selection',
      string: 'Invoice Status',
      readonly: true,
      selection: [
        ['upselling', 'Upselling Opportunity'],
        ['invoiced', 'Fully Invoiced'],
        ['to invoice', 'To Invoice'],
        ['no', 'Nothing to Invoice'],
      ],
    },
  });
  expect(await metadata(['invoice_policy'], ['readonly'])).toEqual({
    invoice_policy: { readonly: true },
  });
});

test.each(readMethods)(
  '%s uses consumable policy and independent stored results',
  async (method) => {
    const { prisma } = readFixture(
      { company, state: 'cancel', invoiceOverages: true },
      {
        ...stored,
        product: variant('consu', 'order'),
        qtyDelivered: 9,
        qtyInvoiced: 10,
        saleOrderLineInvoices: [{ id: 1n }],
      },
    );
    const first = { id: 11, invoice_policy: 'order', ...results };
    const second = { id: 21, ...empty };
    expect(await readFlags(prisma, method, fields)).toEqual(
      method.includes('search') ? [second, first] : [first, second],
    );
  },
);

test.each(['extension', null, 'order'])(
  'full service read of policy %s ignores context and company fallback',
  async (policy) => {
    const { prisma } = readFixture({ company }, { ...stored, product: variant('service', policy) });
    expect(
      await callModel(prisma, { model, method: 'read', args: [[11]], kwargs: { context: forged } }),
    ).toMatchObject([
      { id: 11, product_id: [31, 'Work'], invoice_policy: policy ?? false, ...results },
    ]);
  },
);

test.each([null, 'line_note', 'line_section'])(
  'productless %s follows current owner despite stale company',
  async (displayType) => {
    const { prisma, state } = readFixture(
      { company },
      { ...stored, productId: null, companyId: 99n, displayType },
      { companyId: 2n, company: { companySale: { saleInvoicePolicy: 'custom' } } },
    );
    const read = () =>
      callModel(prisma, {
        model,
        method: 'read',
        args: [[11], fields],
        kwargs: { context: forged },
      });
    expect(await read()).toEqual([{ id: 11, invoice_policy: 'delivery', ...results }]);
    Object.assign(state.saleOrderLine[0]!, { orderId: 20n });
    expect(await read()).toEqual([{ id: 11, invoice_policy: 'custom', ...results }]);
    Object.assign(state.saleOrder[1]!, { company: { companySale: null } });
    expect(await read()).toEqual([{ id: 11, invoice_policy: false, ...results }]);
  },
);

test.each(
  [undefined, true, [1], ' ', 'bad', '1e999', Infinity, NaN].map((qtyToInvoice) => ({
    qtyToInvoice,
  })),
)('invalid quantity %# is lazy', async ({ qtyToInvoice }) => {
  const { prisma } = readFixture({}, { ...stored, qtyToInvoice });
  expect(await readFlags(prisma, 'read', ['invoice_status'])).toContainEqual({
    id: 11,
    invoice_status: 'upselling',
  });
  await expect(readFlags(prisma, 'read', ['qty_to_invoice'])).rejects.toMatchObject({
    status: 400,
  });
});

test('generic policy filter includes productless display lines', async () => {
  const { prisma } = readFixture({ company }, { productId: null, displayType: 'line_note' });
  expect(
    await callModel(prisma, {
      model,
      method: 'search_read',
      args: [[['invoice_policy', '=', 'delivery']], ['invoice_policy']],
    }),
  ).toEqual([{ id: 11, invoice_policy: 'delivery' }]);
});

test.each(['web_read', 'web_search_read'])(
  '%s expands only the first line per owner',
  async (method) => {
    const { prisma } = writePrisma({
      saleOrder: [orderRow({ company }), orderRow({ id: 20n })],
      saleOrderLine: [
        lineRow(11n, 10n, { productId: null, qtyToInvoice: '1e-12', invoiceStatus: 'to invoice' }),
        lineRow(12n, 10n, { ...stored, qtyToInvoice: 'bad' }),
        lineRow(21n, 20n, { qtyToInvoice: false }),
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
      {
        id: 10,
        order_line: [
          {
            id: 11,
            invoice_policy: 'delivery',
            qty_to_invoice: 1e-12,
            invoice_status: 'to invoice',
          },
          { id: 12 },
        ],
      },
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

test('save response uses new product policy and retains stored results after repricing', async () => {
  const db = writePrisma({
    products: new Map([[product.id, product]]),
    saleOrder: [orderRow()],
    saleOrderLine: [lineRow(11n, 10n, { ...stored, productId: null })],
  });
  expect(
    await save(db, [[1, 11, { product_id: 31, price_unit: 42, product_uom_qty: 2.5 }]]),
  ).toEqual([{ id: 10, order_line: [{ id: 11, ...results, invoice_policy: 'order' }] }]);
});

test('late response failure rolls back the header, lines and totals', async () => {
  const db = writePrisma({
    saleOrder: [orderRow()],
    saleOrderLine: [lineRow(11n, 10n, { qtyToInvoice: 'bad' })],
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
  const values = {
    name: 'Changed',
    [field]: field === 'invoice_policy' ? 'order' : field === 'invoice_status' ? 'no' : 5,
  };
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
