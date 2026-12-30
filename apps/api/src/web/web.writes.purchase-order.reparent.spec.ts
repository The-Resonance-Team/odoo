import { describe, expect, test } from 'bun:test';

import { lineMethods, saveLines } from './web.purchase-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.purchase-order.spec-support';

const moves = [
  ['UPDATE', [1, 11, { order_id: 20 }]],
  ['LINK', [4, 11, 0]],
  ['SET', [6, 0, [11, 21]]],
] as const;
const moveCases = lineMethods.flatMap((method) =>
  moves.map(([label, command]) => [method, label, command] as const),
);

describe('purchase line current ownership, without an old-parent lock', () => {
  test.each(moveCases)(
    '%s %s may move a product from purchase to draft and refresh both totals',
    async (method, _label, command) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n })],
        purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n, { priceUnit: 50 })],
      });
      await saveLines(prisma, [command], method, [20]);
      expect(state.purchaseOrderLine.map((row) => row.orderId)).toEqual([20n, 20n]);
      expect(state.purchaseOrder.map((row) => row.amountTotal)).toEqual([0, 150]);
    },
  );

  test.each(moveCases)(
    '%s %s then DELETE uses the rewritten current owner, not old state',
    async (method, _label, command) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n })],
        purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n, { priceUnit: 50 })],
      });
      await saveLines(prisma, [command, [2, 11, 0]], method, [20]);
      expect(state.purchaseOrderLine.map((row) => row.id)).toEqual([21n]);
      expect(state.purchaseOrder.map((row) => row.amountTotal)).toEqual([0, 50]);
    },
  );

  test.each([2, 3])(
    'removal %s before UPDATE checks purchase ownership before the later move',
    async (opcode) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n })],
        purchaseOrderLine: [lineRow(11n, 10n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [opcode, 11, 0],
            [1, 11, { order_id: 20 }],
          ],
          'web_save',
          [20],
        ),
      ).rejects.toThrow('Cannot delete');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s SET only guards removals, not retained/added purchase product lines',
    async (method) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n, state: 'purchase' })],
        purchaseOrderLine: [
          lineRow(11n, 10n),
          lineRow(12n, 10n, { displayType: 'line_note' }),
          lineRow(21n, 20n, { priceUnit: 40 }),
        ],
      });
      await saveLines(prisma, [[6, 0, [11, 21]]], method);
      expect(state.purchaseOrderLine.map((row) => [row.id, row.orderId])).toEqual([
        [11n, 10n],
        [21n, 10n],
      ]);
      expect(state.purchaseOrder.map((row) => row.amountTotal)).toEqual([140, 0]);
    },
  );

  test('non-destructive multi-parent SET reparents retained products to the last selected parent', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n, state: 'purchase' })],
      purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n, { priceUnit: 50 })],
    });
    await saveLines(prisma, [[6, 0, [11, 21]]], 'web_save', [10, 20]);
    expect(state.purchaseOrderLine.map((row) => row.orderId)).toEqual([20n, 20n]);
    expect(state.purchaseOrder.map((row) => row.amountTotal)).toEqual([0, 150]);
  });
});
