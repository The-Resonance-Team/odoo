import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

const refusal = 'You cannot modify the product of this order line.';
const forged = {
  uid: 1,
  groups: ['base.group_system'],
  product_updatable: true,
  product_id: 31,
  state: 'draft',
  locked: false,
  is_downpayment: false,
  qty_invoiced: 0,
  qty_delivered: 0,
  skip_intercompany_sync: true,
  sale_write_from_compute: true,
  from_services_and_material: true,
};
const corruptLines = [
  { productId: undefined },
  { productId: 0n },
  { productId: '30' },
  { productId: false },
  { isDownpayment: undefined },
  { isDownpayment: 'false' },
  { isDownpayment: 0 },
  { qtyInvoiced: undefined },
  { qtyInvoiced: NaN },
  { qtyInvoiced: Infinity },
  { qtyInvoiced: '' },
  { qtyInvoiced: true },
  { qtyInvoiced: [] },
  { qtyDelivered: undefined },
  { qtyDelivered: 'bad' },
  { qtyDelivered: {} },
  { orderId: undefined },
  { orderId: null },
  { orderId: 0n },
  { orderId: 999n },
];
const corruptOwners = [
  { state: undefined },
  { state: null },
  { state: 'done' },
  { locked: undefined },
  { locked: 'false' },
  { locked: 0 },
];

describe('Wave 96 product-change authority and strict stored-data boundary', () => {
  test.each(lineMethods)(
    '%s caller context and kwargs cannot supply product authority',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [lineRow(11n, 10n, { qtyInvoiced: 1 })],
      });
      const before = structuredClone(state);
      await expect(
        callModel(
          prisma,
          {
            model: 'sale.order',
            method,
            args: [[10], { order_line: [[1, 11, { product_id: 31 }]] }],
            kwargs: { ...forged, context: forged, specification: {} },
          },
          sessionUser,
        ),
      ).rejects.toThrow(refusal);
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)('%s forged uid does not authenticate product writes', async (method) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow()],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      callModel(prisma, {
        model: 'sale.order',
        method,
        args: [[10], { order_line: [[1, 11, { product_id: 31 }]] }],
        kwargs: { uid: 1, context: forged },
      }),
    ).rejects.toThrow('write access requires an authenticated session');
    expect(state).toEqual(before);
  });

  test.each(
    lineMethods.flatMap((method) =>
      [
        'product_updatable',
        'is_downpayment',
        'qty_invoiced',
        'qty_delivered',
        'state',
        'locked',
      ].map((field) => [method, field] as const),
    ),
  )('%# %s authority field %s is not writable', async (method, field) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow()],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [[1, 11, { product_id: 31, [field]: false }]], method),
    ).rejects.toThrow();
    expect(state).toEqual(before);
  });

  test.each(lineMethods.flatMap((method) => corruptLines.map((line) => [method, line] as const)))(
    '%# %s corrupt stored line %j fails closed',
    async (method, line) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow()],
        saleOrderLine: [lineRow(11n, 10n, line)],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[1, 11, { product_id: 31 }]], method)).rejects.toThrow();
      expect(state).toEqual(before);
    },
  );

  test.each(
    lineMethods.flatMap((method) => corruptOwners.map((owner) => [method, owner] as const)),
  )('%# %s corrupt owner %j fails closed', async (method, owner) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow(owner)],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[1, 11, { product_id: 31 }]], method)).rejects.toThrow();
    expect(state).toEqual(before);
  });

  test.each(
    lineMethods.flatMap((method) =>
      ['qtyInvoiced', 'qtyDelivered'].map((quantity) => [method, quantity] as const),
    ),
  )('%# %s stored decimal %s uses strict positive comparison', async (method, quantity) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [lineRow(11n, 10n, { [quantity]: '0.000000000001' })],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[1, 11, { product_id: 31 }]], method)).rejects.toThrow(refusal);
    expect(state).toEqual(before);
  });
});
