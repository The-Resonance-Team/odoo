import { describe, expect, test } from 'bun:test';

import { lineMethods, saveLines } from './web.purchase-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.purchase-order.spec-support';

const introducedCases = lineMethods.flatMap((method) =>
  [
    [1, 21, { order_id: 10 }],
    [4, 21, 0],
  ].map((command) => [method, command] as const),
);
const createCases = lineMethods.flatMap((method) =>
  [
    [5, 0, 0],
    [6, 0, []],
  ].map((command) => [method, command] as const),
);

describe('purchase order_line guards follow the rewrite command sequence', () => {
  test.each(introducedCases)('%s removal sees an earlier reparent %s', async (method, command) => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n })],
      purchaseOrderLine: [lineRow(21n, 20n)],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [command, [5, 0, 0]], method)).rejects.toThrow('Cannot delete');
    expect(state).toEqual(before);
  });

  test.each(createCases)(
    '%s removal %s sees an earlier created product line',
    async (method, command) => {
      const { prisma, state } = writePrisma({ purchaseOrder: [orderRow({ state: 'purchase' })] });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [[0, 0, { name: 'New product', product_qty: 1, price_unit: 10 }], command],
          method,
          [10],
          { note: 'ROLLBACK' },
        ),
      ).rejects.toThrow('Cannot delete');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s permits a created note then CLEAR in rewrite order',
    async (method) => {
      const { prisma, state } = writePrisma({ purchaseOrder: [orderRow({ state: 'purchase' })] });
      await saveLines(
        prisma,
        [
          [0, 0, { name: 'New note', product_qty: 0, price_unit: 0, display_type: 'line_note' }],
          [5, 0, 0],
        ],
        method,
      );
      expect(state.purchaseOrderLine).toEqual([]);
      expect(state.purchaseOrder[0]?.amountTotal).toBe(0);
    },
  );

  test.each(lineMethods)(
    '%s rolls back earlier allowed deletion and line/header edits',
    async (method) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n })],
        purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [1, 21, { name: 'ROLLBACK' }],
            [3, 21, 0],
            [2, 11, 0],
          ],
          method,
          [10, 20],
          { note: 'ROLLBACK' },
        ),
      ).rejects.toThrow('Cannot delete');
      expect(state).toEqual(before);
    },
  );

  test.each([false, null])(
    'same normalized product type %s cannot bypass a later deletion',
    async (display_type) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' })],
        purchaseOrderLine: [lineRow(11n, 10n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [1, 11, { display_type, name: 'ROLLBACK' }],
            [2, 11, 0],
          ],
          'web_save',
        ),
      ).rejects.toThrow('Cannot delete');
      expect(state).toEqual(before);
    },
  );

  test('a target deleted earlier in the sequence fails closed on a second deletion', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow()],
      purchaseOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [
        [2, 11, 0],
        [3, 11, 0],
      ]),
    ).rejects.toThrow('purchase line 11 not found');
    expect(state).toEqual(before);
  });

  test('CREATE remains allowed on purchase orders and creates one line per selected parent', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n, state: 'purchase' })],
    });
    const result = await saveLines(
      prisma,
      [[0, 0, { product_qty: 2, price_unit: 15 }]],
      'web_save',
      [10, 20],
    );
    expect(state.purchaseOrderLine.map((row) => row.orderId)).toEqual([10n, 20n]);
    expect(result).toMatchObject([
      { id: 10, amount_total: 30, order_line: [100] },
      { id: 20, amount_total: 30, order_line: [101] },
    ]);
  });
});
