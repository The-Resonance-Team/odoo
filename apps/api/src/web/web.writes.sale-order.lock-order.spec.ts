import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

const forged = {
  uid: 1,
  groups: ['base.group_system'],
  locked: false,
  state: 'draft',
  is_downpayment: true,
  from_services_and_material: true,
};
const moves = [
  [1, 21, { order_id: 10 }],
  [4, 21, 0],
  [6, 0, [21]],
] as const;

describe('Wave 95 immediate ownership, authority and rollback', () => {
  test.each(
    lineMethods.flatMap((method) =>
      moves.flatMap((move) => [false, true].map((moveFirst) => [method, move, moveFirst] as const)),
    ),
  )('%# %s earlier move determines later protected edit', async (method, move, moveFirst) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ locked: true }), orderRow({ id: 20n, amountTotal: 100 })],
      saleOrderLine: [lineRow(21n, 20n)],
    });
    const before = structuredClone(state);
    const edit = [1, 21, { price_unit: 25 }];
    const commands = moveFirst ? [move, edit] : [edit, move];
    if (moveFirst) {
      await expect(saveLines(prisma, commands, method, [10], { note: 'Rollback' })).rejects.toThrow(
        'locked order',
      );
      expect(state).toEqual(before);
    } else {
      await saveLines(prisma, commands, method);
      expect(state.saleOrderLine[0]).toMatchObject({ orderId: 10n, priceUnit: 25, priceTotal: 25 });
      expect(state.saleOrder.map((order) => order.amountTotal)).toEqual([25, 0]);
    }
  });

  test.each(
    lineMethods.flatMap((method) =>
      moves.flatMap((move) => [false, true].map((moveFirst) => [method, move, moveFirst] as const)),
    ),
  )(
    '%# %s locked source cannot be escaped in either tuple order',
    async (method, move, moveFirst) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, locked: true })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      const before = structuredClone(state);
      const edit = [1, 21, { sequence: 4 }];
      await expect(
        saveLines(prisma, moveFirst ? [move, edit] : [edit, move], method),
      ).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s late lock failure rolls back header/create/edit/delete/move and old/new totals',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [
          orderRow({ amountTotal: 200 }),
          orderRow({ id: 20n, amountTotal: 100 }),
          orderRow({ id: 30n, locked: true, amountTotal: 100 }),
        ],
        saleOrderLine: [lineRow(11n, 10n), lineRow(12n, 10n), lineRow(21n, 20n), lineRow(31n, 30n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [0, 0, { name: 'Created', product_id: 30, product_uom_qty: 2, price_unit: 50 }],
            [1, 11, { price_unit: 15 }],
            [2, 12, 0],
            [4, 21, 0],
            [1, 31, { discount: 0 }],
          ],
          method,
          [10],
          { note: 'Must rollback', origin: 'W95' },
        ),
      ).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)('%s context has no lock or down-payment authority', async (method) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ locked: true })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [[1, 11, { name: 'Not a down payment' }]], method, [10], {}, forged),
    ).rejects.toThrow('locked order');
    expect(state).toEqual(before);
    await expect(
      callModel(prisma, {
        model: 'sale.order',
        method,
        args: [[10], { order_line: [[1, 11, { name: 'No' }]] }],
        kwargs: { uid: 1, groups: forged.groups, context: forged, specification: {} },
      }),
    ).rejects.toThrow('authenticated session');
    expect(state).toEqual(before);
  });

  test.each(lineMethods)(
    '%s foreign unlocked owner remains writable under selected locked parent',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true }), orderRow({ id: 20n })],
        saleOrderLine: [lineRow(21n, 20n, { locked: true, state: 'sale' })],
      });
      await saveLines(prisma, [[1, 21, { name: 'Allowed' }]], method, [10, 20]);
      expect(state.saleOrderLine[0]).toMatchObject({ orderId: 20n, name: 'Allowed' });
    },
  );

  test.each(lineMethods)(
    '%s header flag writes retain existing immediate behavior, not a lock workflow',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      await saveLines(prisma, [[1, 11, { price_unit: 20 }]], method, [10], { locked: false });
      expect(state.saleOrder[0]).toMatchObject({ locked: false, amountTotal: 20 });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [[1, 11, { price_unit: 20 }]], method, [10], { locked: true }),
      ).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );
});
