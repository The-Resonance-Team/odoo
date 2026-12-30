import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';
import {
  company,
  currency,
  header,
  lineRow,
  orderRow,
  partner,
  percentTax,
  product,
  sessionUser,
  writePrisma,
} from './web.sale-order.spec-support';

describe('sale.order line read descriptor and order_line projection', () => {
  test('fields_get and read expose order_line as an id list', async () => {
    const prisma = prismaWith({
      saleOrder: {
        findMany: async () => [
          {
            ...orderRow(),
            partner,
            partnerInvoice: partner,
            partnerShipping: partner,
            company,
            currency,
            saleOrderLines: [{ id: 21n }, { id: 22n }],
          },
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'sale.order',
        method: 'fields_get',
        args: [['order_line'], ['type', 'string', 'relation']],
      }),
    ).toEqual({
      order_line: { type: 'one2many', string: 'Order Lines', relation: 'sale.order.line' },
    });
    expect(
      await callModel(prisma, {
        model: 'sale.order',
        method: 'read',
        args: [[10], ['order_line']],
      }),
    ).toEqual([{ id: 10, order_line: [21, 22] }]);
  });

  test('sale.order.line fields_get lists its minimal descriptor', async () => {
    expect(
      await callModel(prismaWith({}), {
        model: 'sale.order.line',
        method: 'fields_get',
        args: [
          ['order_id', 'price_subtotal', 'display_type'],
          ['type', 'string'],
        ],
      }),
    ).toEqual({
      order_id: { type: 'many2one', string: 'Order Reference' },
      price_subtotal: { type: 'monetary', string: 'Untaxed Amount' },
      display_type: { type: 'selection', string: 'Display Type' },
    });
  });

  test('sale.order.line read projects its minimal Odoo field set', async () => {
    const prisma = prismaWith({
      saleOrderLine: {
        findMany: async () => [
          {
            ...lineRow(21n, 10n, {
              priceUnit: 100,
              productUomQty: 2,
              discount: 10,
              priceSubtotal: 180,
              priceTotal: 180,
              displayType: null,
            }),
            order: { id: 10n, name: 'S00010' },
            product,
          },
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'sale.order.line',
        method: 'read',
        args: [
          [21],
          [
            'order_id',
            'product_id',
            'name',
            'product_uom_qty',
            'price_unit',
            'discount',
            'price_subtotal',
            'price_total',
            'sequence',
            'display_type',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 21,
        order_id: [10, 'S00010'],
        product_id: [30, 'Chair'],
        name: 'Line 21',
        product_uom_qty: 2,
        price_unit: 100,
        discount: 10,
        price_subtotal: 180,
        price_total: 180,
        sequence: 10,
        display_type: false,
      },
    ]);
  });
});

describe('sale.order writes', () => {
  test('create applies header values and line commands 0-4 in one transaction', async () => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow()],
      saleOrderLine: [
        lineRow(11n, 10n, { priceUnit: 20, taxIds: [] }),
        lineRow(12n, 10n, { priceUnit: 30, taxIds: [] }),
        lineRow(13n, 10n, { priceUnit: 40, taxIds: [] }),
        lineRow(14n, 10n, { priceUnit: 50, taxIds: [] }),
      ],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'sale.order',
          method: 'create',
          args: [
            {
              ...header,
              order_line: [
                [0, 0, { name: 'New', product_uom_qty: 2, price_unit: 100, discount: 10 }],
                [1, 11, { price_unit: 25, order_id: 100 }],
                [2, 12, 0],
                [3, 13, 0],
                [4, 14, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.saleOrder).toHaveLength(2);
    expect(state.saleOrder.find((row) => row.id === 100n)).toMatchObject({
      id: 100n,
      name: 'S00099',
      dateOrder: new Date('2026-04-01T09:00:00Z'),
      state: 'draft',
      documentTaxMode: 'tax_excluded',
      // New 180 + 25 + 50 = 255
      amountUntaxed: 255,
      amountTax: 0,
      amountTotal: 255,
    });
    expect(state.saleOrderLine.map((line) => [line.id, line.orderId, line.priceUnit])).toEqual([
      [11n, 100n, 25],
      [14n, 100n, 50],
      [101n, 100n, 100],
    ]);
    expect(state.saleOrderLine.find((line) => line.id === 101n)).toMatchObject({
      name: 'New',
      productUomQty: 2,
      discount: 10,
      priceSubtotal: 180,
      priceTotal: 180,
      priceTax: 0,
      customerLead: 0,
      sequence: 10,
    });
    expect(state.saleOrderLine.some((line) => line.id === 12n || line.id === 13n)).toBe(false);
  });

  test("create accepts Odoo's one-element values list and write recomputes every target order", async () => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ id: 10n, name: 'S00010' })],
      saleOrderLine: [lineRow(11n, 10n, { priceUnit: 10 }), lineRow(12n, 99n, { priceUnit: 20 })],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'sale.order',
          method: 'create',
          args: [[{ ...header, order_line: [[0, 0, { name: 'One', price_unit: 5 }]] }]],
        },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.saleOrder.find((row) => row.id === 100n)).toMatchObject({ amountTotal: 5 });
    await callModel(
      prisma,
      { model: 'sale.order', method: 'write', args: [[10, 100], { origin: 'BATCH' }] },
      sessionUser,
    );
    expect(state.saleOrder.find((row) => row.id === 10n)?.amountTotal).toBe(10);
    expect(state.saleOrder.find((row) => row.id === 100n)?.amountTotal).toBe(5);
    expect(state.saleOrderLine.find((row) => row.id === 12n)?.orderId).toBe(99n);
  });

  test('write applies CLEAR(5) and SET(6) with cascade unlink and recomputes totals', async () => {
    const tax = percentTax(9n, 10);
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow(), orderRow({ id: 99n })],
      saleOrderLine: [
        lineRow(11n, 10n, { taxIds: [] }),
        lineRow(12n, 10n, { taxIds: [] }),
        lineRow(21n, 99n, { priceUnit: 200, productUomQty: 1, taxIds: [9n] }),
        lineRow(22n, 99n, { priceUnit: 50, productUomQty: 2, taxIds: [] }),
      ],
      accountTax: [tax],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'sale.order',
          method: 'write',
          args: [
            [10],
            {
              client_order_ref: 'PO-7',
              order_line: [
                [5, 0, 0],
                [6, 0, [21, 22]],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.saleOrder[0]).toMatchObject({
      clientOrderRef: 'PO-7',
      amountUntaxed: 300,
      amountTax: 20,
      amountTotal: 320,
    });
    expect(state.saleOrderLine.map((line) => line.id)).toEqual([21n, 22n]);
    expect(state.saleOrderLine.find((line) => line.id === 21n)).toMatchObject({
      orderId: 10n,
      priceSubtotal: 200,
      priceTotal: 220,
      priceTax: 20,
    });
  });
});
