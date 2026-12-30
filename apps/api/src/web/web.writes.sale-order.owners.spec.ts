import { describe, expect, test } from 'bun:test';

import { lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

describe('sales deletion targets and stricter corruption validation', () => {
  test.each(lineMethods.flatMap((method) => [2, 3].map((op) => [method, op] as const)))(
    '%s %s protects foreign confirmed owner despite outer draft',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, state: 'sale' })],
        saleOrderLine: [lineRow(21n, 20n, { state: 'draft' })],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[op, 21, 0]], method)).rejects.toThrow('Once a sales order');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods.flatMap((method) => [2, 3].map((op) => [method, op] as const)))(
    '%s %s allows foreign draft owner despite outer sale',
    async (method, op) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' }), orderRow({ id: 20n })],
        saleOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n, { state: 'sale' })],
      });
      await saveLines(prisma, [[op, 21, 0]], method);
      expect(state.saleOrderLine.map((row) => row.id)).toEqual([11n]);
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([100, 0]);
    },
  );

  test.each(
    lineMethods.flatMap((method) =>
      [
        [5, 0, 0],
        [6, 0, [11]],
      ].map((command) => [method, command] as const),
    ),
  )('%s %j refuses mixed selected parents atomically', async (method, command) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow(), orderRow({ id: 20n, state: 'sale' })],
      saleOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n)],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [command], method, [10, 20], { origin: 'ROLLBACK' }),
    ).rejects.toThrow('Once a sales order');
    expect(state).toEqual(before);
  });

  test.each([null, undefined, 'done', 'unknown'])(
    'invalid stored owner state %s fails closed even for notes',
    async (state) => {
      const { prisma, state: db } = writePrisma({
        saleOrder: [orderRow({ state })],
        saleOrderLine: [lineRow(11n, 10n, { displayType: 'line_note' })],
      });
      const before = structuredClone(db);
      await expect(saveLines(prisma, [[5, 0, 0]])).rejects.toThrow('owning order state');
      expect(db).toEqual(before);
    },
  );

  test.each([null, undefined, 0n, 999n])(
    'missing/invalid stored owner %s fails closed',
    async (orderId) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow()],
        saleOrderLine: [lineRow(11n, 10n, { orderId })],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[2, 11, 0]])).rejects.toThrow('owning order');
      expect(state).toEqual(before);
    },
  );

  test.each([undefined, 'unknown', 0])(
    'invalid stored display type %s fails closed',
    async (displayType) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow()],
        saleOrderLine: [lineRow(11n, 10n, { displayType })],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[6, 0, []]])).rejects.toThrow(
        'invalid stored sales line display_type',
      );
      expect(state).toEqual(before);
    },
  );

  test.each([2, 3])('missing explicit target %s fails closed', async (op) => {
    const { prisma, state } = writePrisma({ saleOrder: [orderRow()] });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[op, 999, 0]])).rejects.toThrow('unknown related record');
    expect(state).toEqual(before);
  });

  test('second removal of an earlier-deleted target fails closed and rolls back', async () => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow()],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [
        [2, 11, 0],
        [3, 11, 0],
      ]),
    ).rejects.toThrow('sales line 11 not found');
    expect(state).toEqual(before);
  });
});
