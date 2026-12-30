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
} from './web.purchase-order.spec-support';

describe('purchase.order.line read descriptor and order_line projection', () => {
  test('fields_get and read expose order_line as an id list', async () => {
    const prisma = prismaWith({
      purchaseOrder: {
        findMany: async () => [
          {
            ...orderRow(),
            partner,
            company,
            currency,
            purchaseOrderLines: [{ id: 21n }, { id: 22n }],
          },
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'fields_get',
        args: [['order_line'], ['type', 'string', 'relation']],
      }),
    ).toEqual({
      order_line: { type: 'one2many', string: 'Order Lines', relation: 'purchase.order.line' },
    });
    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'read',
        args: [[10], ['order_line']],
      }),
    ).toEqual([{ id: 10, order_line: [21, 22] }]);
  });

  test('purchase.order.line fields_get lists its minimal descriptor', async () => {
    expect(
      await callModel(prismaWith({}), {
        model: 'purchase.order.line',
        method: 'fields_get',
        args: [
          ['order_id', 'product_qty', 'price_subtotal', 'display_type'],
          ['type', 'string'],
        ],
      }),
    ).toEqual({
      order_id: { type: 'many2one', string: 'Order Reference' },
      product_qty: { type: 'float', string: 'Quantity' },
      price_subtotal: { type: 'monetary', string: 'Subtotal' },
      display_type: { type: 'selection', string: 'Display Type' },
    });
  });

  test('purchase.order.line read projects its minimal Odoo field set', async () => {
    const prisma = prismaWith({
      purchaseOrderLine: {
        findMany: async () => [
          {
            ...lineRow(21n, 10n, {
              priceUnit: 100,
              productQty: 2,
              discount: 10,
              priceSubtotal: 180,
              priceTotal: 180,
              displayType: null,
            }),
            order: { id: 10n, name: 'P00010' },
            product,
          },
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'purchase.order.line',
        method: 'read',
        args: [
          [21],
          [
            'order_id',
            'product_id',
            'name',
            'product_qty',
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
        order_id: [10, 'P00010'],
        product_id: [30, 'Chair'],
        name: 'Line 21',
        product_qty: 2,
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

describe('purchase.order writes', () => {
  test('create applies header values and line commands 0-4 in one transaction', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ id: 20n })],
      purchaseOrderLine: [
        lineRow(11n, 100n, { priceUnit: 20 }),
        lineRow(12n, 20n, { priceUnit: 30 }),
        lineRow(13n, 20n, { priceUnit: 40 }),
        lineRow(14n, 20n, { priceUnit: 50 }),
      ],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'create',
          args: [
            {
              ...header,
              order_line: [
                [0, 0, { name: 'New', product_qty: 2, price_unit: 100, discount: 10 }],
                [1, 11, { price_unit: 25 }],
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
    expect(state.purchaseOrder).toHaveLength(2);
    expect(state.purchaseOrder.find((row) => row.id === 100n)).toMatchObject({
      id: 100n,
      name: 'P00099',
      dateOrder: new Date('2026-04-01T09:00:00Z'),
      priority: '0',
      state: 'draft',
      invoiceStatus: 'no',
      documentTaxMode: 'tax_excluded',
      // New 180 + 25 + 50 = 255
      amountUntaxed: 255,
      amountTax: 0,
      amountTotal: 255,
      amountTotalCc: 255,
    });
    expect(state.purchaseOrderLine.map((line) => [line.id, line.orderId, line.priceUnit])).toEqual([
      [11n, 100n, 25],
      [14n, 100n, 50],
      [101n, 100n, 100],
    ]);
    expect(state.purchaseOrderLine.find((line) => line.id === 101n)).toMatchObject({
      name: 'New',
      productQty: 2,
      discount: 10,
      priceSubtotal: 180,
      priceTotal: 180,
      priceTax: 0,
      sequence: 10,
    });
    expect(state.purchaseOrderLine.some((line) => line.id === 12n || line.id === 13n)).toBe(false);
  });

  test("create accepts Odoo's one-element values list and write recomputes every target order", async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ id: 10n, name: 'P00010' })],
      purchaseOrderLine: [
        lineRow(11n, 10n, { priceUnit: 10 }),
        lineRow(12n, 99n, { priceUnit: 20 }),
      ],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'create',
          args: [
            [{ ...header, order_line: [[0, 0, { name: 'One', product_qty: 1, price_unit: 5 }]] }],
          ],
        },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.purchaseOrder.find((row) => row.id === 100n)).toMatchObject({ amountTotal: 5 });
    await callModel(
      prisma,
      { model: 'purchase.order', method: 'write', args: [[10, 100], { origin: 'BATCH' }] },
      sessionUser,
    );
    expect(state.purchaseOrder.find((row) => row.id === 10n)?.amountTotal).toBe(10);
    expect(state.purchaseOrder.find((row) => row.id === 100n)?.amountTotal).toBe(5);
    expect(state.purchaseOrderLine.find((row) => row.id === 12n)?.orderId).toBe(99n);
  });

  test('write applies CLEAR(5) and SET(6) with cascade unlink and recomputes totals', async () => {
    const tax = percentTax(9n, 10);
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow()],
      purchaseOrderLine: [
        lineRow(11n, 10n),
        lineRow(12n, 10n),
        lineRow(21n, 99n, { priceUnit: 200, productQty: 1, taxIds: [9n] }),
        lineRow(22n, 99n, { priceUnit: 50, productQty: 2 }),
      ],
      accountTax: [tax],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'write',
          args: [
            [10],
            {
              partner_ref: 'VEND-7',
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
    expect(state.purchaseOrder[0]).toMatchObject({
      partnerRef: 'VEND-7',
      amountUntaxed: 300,
      amountTax: 20,
      amountTotal: 320,
      amountTotalCc: 320,
    });
    expect(state.purchaseOrderLine.map((line) => line.id)).toEqual([21n, 22n]);
    expect(state.purchaseOrderLine.find((line) => line.id === 21n)).toMatchObject({
      orderId: 10n,
      priceSubtotal: 200,
      priceTotal: 220,
      priceTax: 20,
    });
  });
});
