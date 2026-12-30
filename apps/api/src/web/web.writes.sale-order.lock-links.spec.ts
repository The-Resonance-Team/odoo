import { describe, expect, test } from 'bun:test';

import { lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

const moves = [
  [1, 21, { order_id: 10 }],
  [4, 21, 0],
  [6, 0, [21]],
] as const;

describe('Wave 95 protected inverse writes through all commands', () => {
  test.each(lineMethods.flatMap((method) => moves.map((command) => [method, command] as const)))(
    '%# %s foreign locked owner rejects update/link/set',
    async (method, command) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, locked: true })],
        saleOrderLine: [lineRow(21n, 20n, { isDownpayment: true, state: 'draft', locked: false })],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [command], method, [10], { note: 'Rollback' }),
      ).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods.flatMap((method) => moves.map((command) => [method, command] as const)))(
    '%# %s destination lock is not an old-owner lock',
    async (method, command) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true }), orderRow({ id: 20n, amountTotal: 100 })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      await saveLines(prisma, [command], method);
      expect(state.saleOrderLine[0]?.orderId).toBe(10n);
      expect(state.saleOrder.map((order) => order.amountTotal)).toEqual([100, 0]);
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [
        [6, 0, [11]],
        [1, 11, { order_id: 10 }],
      ].map((command) => [method, command] as const),
    ),
  )(
    '%# %s retained LINK is harmless; retained SET and inverse UPDATE are writes',
    async (method, command) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      await saveLines(
        prisma,
        [
          [4, 11, 0],
          [4, 11, 0],
        ],
        method,
      );
      expect(state.saleOrderLine[0]?.orderId).toBe(10n);
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[4, 11, 0], command], method)).rejects.toThrow(
        'locked order',
      );
      expect(state).toEqual(before);
    },
  );
  test.each(lineMethods.flatMap((method) => [4, 6].map((op) => [method, op] as const)))(
    '%# %s mixed visits cannot move a line out of newly locked ownership',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true }), orderRow({ id: 20n })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [[op, op === 4 ? 21 : 0, op === 4 ? 0 : [21]]], method, [10, 20]),
      ).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods.flatMap((method) => [4, 6].map((op) => [method, op] as const)))(
    '%# %s reverse mixed visits end in locked destination',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true }), orderRow({ id: 20n })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      await saveLines(prisma, [[op, op === 4 ? 21 : 0, op === 4 ? 0 : [21]]], method, [20, 10]);
      expect(state.saleOrderLine[0]?.orderId).toBe(10n);
      expect(state.saleOrder.map((order) => order.amountTotal)).toEqual([100, 0]);
    },
  );

  test.each(lineMethods.flatMap((method) => [4, 6].map((op) => [method, op] as const)))(
    '%# %s checks the entire inverse batch before writing',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, locked: true }), orderRow({ id: 30n })],
        saleOrderLine: [lineRow(21n, 20n), lineRow(31n, 30n)],
      });
      const before = structuredClone(state);
      const commands =
        op === 4
          ? [
              [4, 31, 0],
              [4, 21, 0],
            ]
          : [[6, 0, [31, 21]]];
      await expect(saveLines(prisma, commands, method)).rejects.toThrow('locked order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods.flatMap((method) => [2, 3, 5, 6].map((op) => [method, op] as const)))(
    '%# %s lock alone never replaces deletion predicate',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ locked: true })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      await saveLines(prisma, [[op, op === 2 || op === 3 ? 11 : 0, op === 6 ? [] : 0]], method);
      expect(state.saleOrderLine).toEqual([]);
    },
  );

  test.each(lineMethods)('%s empty SET/LINK list leaves no protected write', async (method) => {
    const { prisma, state } = writePrisma({ saleOrder: [orderRow({ locked: true })] });
    await saveLines(prisma, [[6, 0, []]], method);
    expect(state.saleOrderLine).toEqual([]);
  });
});
