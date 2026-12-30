import { describe, expect, test } from 'bun:test';

import { lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

describe('sales guard uses current ordered transaction state, not Odoo deferred batching', () => {
  test.each(lineMethods)(
    '%s CLEAR before LINK allows the later moved line to remain',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' }), orderRow({ id: 20n })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      await saveLines(
        prisma,
        [
          [5, 0, 0],
          [4, 21, 0],
        ],
        method,
      );
      expect(state.saleOrderLine[0]).toMatchObject({ id: 21n, orderId: 10n });
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([100, 0]);
    },
  );

  test.each(lineMethods)(
    '%s CLEAR before CREATE allows the later ordinary line to remain',
    async (method) => {
      const { prisma, state } = writePrisma({ saleOrder: [orderRow({ state: 'sale' })] });
      await saveLines(
        prisma,
        [
          [5, 0, 0],
          [0, 0, { price_unit: 25 }],
        ],
        method,
      );
      expect(state.saleOrderLine).toHaveLength(1);
      expect(state.saleOrder[0]?.amountTotal).toBe(25);
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [
        [1, 21, { order_id: 10 }],
        [4, 21, 0],
      ].flatMap((move) =>
        [
          [5, 0, 0],
          [6, 0, []],
        ].map((remove) => [method, move, remove] as const),
      ),
    ),
  )('%s sees earlier move %j before %j', async (method, move, remove) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' }), orderRow({ id: 20n })],
      saleOrderLine: [lineRow(21n, 20n)],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [move, remove], method)).rejects.toThrow('Once a sales order');
    expect(state).toEqual(before);
  });

  test.each(lineMethods.flatMap((method) => [2, 3].map((op) => [method, op] as const)))(
    '%s move from sale to draft before %s allows deletion and both totals refresh',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, state: 'sale', amountTotal: 100 })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      await saveLines(
        prisma,
        [
          [4, 21, 0],
          [op, 21, 0],
        ],
        method,
      );
      expect(state.saleOrderLine).toEqual([]);
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([0, 0]);
    },
  );

  test.each(lineMethods.flatMap((method) => [2, 3].map((op) => [method, op] as const)))(
    '%s deletion %s before pending move refuses and rolls back',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, state: 'sale' })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [op, 21, 0],
            [1, 21, { order_id: 10 }],
          ],
          method,
        ),
      ).rejects.toThrow('Once a sales order');
      expect(state).toEqual(before);
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [
        [5, 0, 0],
        [6, 0, []],
      ].map((remove) => [method, remove] as const),
    ),
  )('%s %j sees earlier created product on sale owner', async (method, remove) => {
    const { prisma, state } = writePrisma({ saleOrder: [orderRow({ state: 'sale' })] });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [[0, 0, { name: 'New', price_unit: 20 }], remove], method),
    ).rejects.toThrow('Once a sales order');
    expect(state).toEqual(before);
  });

  test.each(lineMethods)(
    '%s allows created display then CLEAR in immediate order',
    async (method) => {
      const { prisma, state } = writePrisma({ saleOrder: [orderRow({ state: 'sale' })] });
      await saveLines(
        prisma,
        [
          [0, 0, { display_type: 'line_note', price_unit: 0, product_uom_qty: 0 }],
          [5, 0, 0],
        ],
        method,
      );
      expect(state.saleOrderLine).toEqual([]);
    },
  );

  test.each(lineMethods)(
    '%s SET retained and added confirmed lines are not deletions',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [
          orderRow({ state: 'sale' }),
          orderRow({ id: 20n, state: 'sale', amountTotal: 100 }),
        ],
        saleOrderLine: [
          lineRow(11n, 10n),
          lineRow(12n, 10n, { displayType: 'line_note' }),
          lineRow(21n, 20n),
        ],
      });
      await saveLines(prisma, [[6, 0, [11, 21]]], method);
      expect(state.saleOrderLine.map((row) => [row.id, row.orderId])).toEqual([
        [11n, 10n],
        [21n, 10n],
      ]);
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([200, 0]);
    },
  );

  test.each(lineMethods)(
    '%s late guard failure rolls back edits, move, create, and allowed deletion',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' }), orderRow({ id: 20n })],
        saleOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n), lineRow(22n, 20n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [1, 21, { name: 'Edited' }],
            [2, 22, 0],
            [0, 0, { display_type: 'line_note' }],
            [4, 21, 0],
            [2, 11, 0],
          ],
          method,
          [10],
          { note: 'ROLLBACK' },
        ),
      ).rejects.toThrow('Once a sales order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s later compute failure rolls back earlier allowed deletion',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow()],
        saleOrderLine: [lineRow(11n, 10n), lineRow(12n, 10n)],
        onLineUpdate: () => {
          throw new Error('late compute failure');
        },
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [2, 11, 0],
            [1, 12, { price_unit: 25 }],
          ],
          method,
          [10],
          { note: 'ROLLBACK' },
        ),
      ).rejects.toThrow('late compute failure');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s CREATE remains allowed with one line per selected parent',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' }), orderRow({ id: 20n, state: 'sale' })],
      });
      await saveLines(prisma, [[0, 0, { product_uom_qty: 2, price_unit: 15 }]], method, [10, 20]);
      expect(state.saleOrderLine.map((row) => row.orderId)).toEqual([10n, 20n]);
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([30, 30]);
    },
  );
});
