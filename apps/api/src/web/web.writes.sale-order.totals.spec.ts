import { expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  header,
  lineRow,
  orderRow,
  percentTax,
  sessionUser,
  writePrisma,
} from './web.sale-order.spec-support';

test('total recomputation honors discount, percent taxes, tax-included mode and display lines', async () => {
  const excludedTax = percentTax(9n, 10, 'tax_excluded');
  const includedTax = percentTax(8n, 20, 'tax_included');
  const { prisma, state } = writePrisma({
    saleOrder: [orderRow({ documentTaxMode: 'tax_excluded' })],
    saleOrderLine: [
      lineRow(11n, 10n, { priceUnit: 100, productUomQty: 2, discount: 10, taxIds: [9n] }),
      lineRow(12n, 10n, {
        displayType: 'line_section',
        name: 'Section',
        priceUnit: 0,
        productUomQty: 0,
        taxIds: [],
      }),
    ],
    accountTax: [excludedTax, includedTax],
  });
  await callModel(
    prisma,
    { model: 'sale.order', method: 'write', args: [[10], { origin: 'WEB' }] },
    sessionUser,
  );
  expect(state.saleOrder[0]).toMatchObject({
    amountUntaxed: 180,
    amountTax: 18,
    amountTotal: 198,
  });
  expect(state.saleOrderLine.find((line) => line.id === 11n)).toMatchObject({
    priceSubtotal: 180,
    priceTax: 18,
    priceTotal: 198,
  });
  expect(state.saleOrderLine.find((line) => line.id === 12n)).toMatchObject({
    priceSubtotal: 0,
    priceTax: 0,
    priceTotal: 0,
  });

  // Tax-included mode on a second order derives tax from the included total.
  const second = writePrisma({
    saleOrder: [orderRow({ id: 20n, documentTaxMode: 'tax_included' })],
    saleOrderLine: [lineRow(21n, 20n, { priceUnit: 120, productUomQty: 1, taxIds: [8n] })],
    accountTax: [includedTax],
  });
  await callModel(
    second.prisma,
    { model: 'sale.order', method: 'write', args: [[20], { origin: 'WEB' }] },
    sessionUser,
  );
  expect(second.state.saleOrder[0]).toMatchObject({
    amountUntaxed: 100,
    amountTax: 20,
    amountTotal: 120,
  });
  expect(second.state.saleOrderLine[0]).toMatchObject({
    priceSubtotal: 100,
    priceTax: 20,
    priceTotal: 120,
  });
});

test('web_save creates and writes with order_line commands and projects the result', async () => {
  const { prisma, state } = writePrisma({
    saleOrder: [orderRow()],
    saleOrderLine: [lineRow(11n, 10n, { priceUnit: 10 })],
  });
  const created = (await callModel(
    prisma,
    {
      model: 'sale.order',
      method: 'web_save',
      args: [
        [],
        {
          ...header,
          order_line: [
            [0, 0, { name: 'Chair', product_uom_qty: 3, price_unit: 40 }],
            [4, 11, 0],
          ],
        },
      ],
      kwargs: { specification: { name: {}, amount_total: {}, order_line: {} } },
    },
    sessionUser,
  )) as Record<string, unknown>[];
  expect(created).toEqual([{ id: 100, name: 'S00099', amount_total: 130, order_line: [11, 101] }]);
  expect(state.saleOrder.find((row) => row.id === 100n)).toMatchObject({
    amountUntaxed: 130,
    amountTotal: 130,
  });
  expect(state.saleOrder.find((row) => row.id === 10n)?.amountTotal).toBe(0);
  expect(state.saleOrderLine.find((line) => line.id === 11n)?.orderId).toBe(100n);

  const saved = (await callModel(
    prisma,
    {
      model: 'sale.order',
      method: 'web_save',
      args: [[100], { order_line: [[1, 101, { price_unit: 50 }]] }],
      kwargs: { specification: { amount_total: {}, order_line: {} } },
    },
    sessionUser,
  )) as Record<string, unknown>[];
  expect(saved).toEqual([{ id: 100, amount_total: 160, order_line: [11, 101] }]);
  expect(state.saleOrder.find((row) => row.id === 100n)).toMatchObject({
    amountUntaxed: 160,
    amountTotal: 160,
  });
});

test('web_save writes when ids are supplied', async () => {
  const { prisma, state } = writePrisma({ saleOrder: [orderRow()] });
  const saved = (await callModel(
    prisma,
    {
      model: 'sale.order',
      method: 'web_save',
      args: [[10], { note: '<p>Hi</p>' }],
      kwargs: { specification: { note: {} } },
    },
    sessionUser,
  )) as Record<string, unknown>[];
  expect(saved).toEqual([{ id: 10, note: '<p>Hi</p>' }]);
  expect(state.saleOrder[0]?.note).toBe('<p>Hi</p>');
});
