import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';

const refusal = 'You cannot modify the product of this order line.';
const moves = [
  [1, 21, { order_id: 10 }],
  [4, 21, 0],
  [6, 0, [21]],
] as const;

describe('Wave 96 immediate current-owner and creation propagation', () => {
  test.each(
    lineMethods.flatMap((method) =>
      moves.flatMap((move) => [false, true].map((first) => [method, move, first] as const)),
    ),
  )('%# %s move=%j first=%s reads actual owner', async (method, move, first) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' }), orderRow({ id: 20n, amountTotal: 100 })],
      saleOrderLine: [lineRow(21n, 20n, { qtyInvoiced: 1, state: 'cancel' })],
    });
    const before = structuredClone(state);
    const change = [1, 21, { product_id: 31 }];
    const operation = saveLines(prisma, first ? [move, change] : [change, move], method);
    if (first) {
      await expect(operation).rejects.toThrow(refusal);
      expect(state).toEqual(before);
    } else {
      await operation;
      expect(state.saleOrderLine[0]).toMatchObject({ productId: 31n, orderId: 10n });
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([100, 0]);
    }
  });

  test.each(lineMethods.flatMap((method) => moves.map((move) => [method, move] as const)))(
    '%# %s move=%j can leave cancelled source before changed product',
    async (method, move) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, state: 'cancel', amountTotal: 100 })],
        saleOrderLine: [lineRow(21n, 20n, { qtyDelivered: 1, state: 'cancel' })],
      });
      await saveLines(prisma, [move, [1, 21, { product_id: 31 }]], method);
      expect(state.saleOrderLine[0]).toMatchObject({ productId: 31n, orderId: 10n });
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([100, 0]);
    },
  );

  test.each(
    lineMethods.flatMap((method) => [true, false].map((forbidden) => [method, forbidden] as const)),
  )('%# %s foreign owner forbidden=%s ignores selected mixed owners', async (method, forbidden) => {
    const { prisma, state } = writePrisma({
      saleOrder: [
        orderRow({ state: 'cancel', locked: true }),
        orderRow({ id: 20n }),
        orderRow({ id: 30n, state: forbidden ? 'cancel' : 'sent' }),
      ],
      saleOrderLine: [lineRow(31n, 30n, { state: forbidden ? 'draft' : 'cancel' })],
    });
    const before = structuredClone(state);
    const operation = saveLines(prisma, [[1, 31, { product_id: 31 }]], method, [10, 20]);
    if (forbidden) {
      await expect(operation).rejects.toThrow(refusal);
      expect(state).toEqual(before);
    } else {
      await operation;
      expect(state.saleOrderLine[0]?.productId).toBe(31n);
    }
  });

  test.each(lineMethods)(
    '%s header unlock is visible before product guard and relock rolls back',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale', locked: true })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      await saveLines(prisma, [[1, 11, { product_id: 31 }]], method, [10], { locked: false });
      expect(state.saleOrderLine[0]?.productId).toBe(31n);
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [[1, 11, { product_id: 30 }]], method, [10], { locked: true }),
      ).rejects.toThrow(refusal);
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s UPDATE order and product together checks pre-write owner',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow(), orderRow({ id: 20n, state: 'cancel' })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [[1, 21, { order_id: 10, product_id: 31 }]], method),
      ).rejects.toThrow(refusal);
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s repeated product writes compare the current stored product',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow()],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      await saveLines(
        prisma,
        [
          [1, 11, { product_id: 31 }],
          [1, 11, { product_id: [31, 'Same'] }],
        ],
        method,
      );
      expect(state.saleOrderLine[0]?.productId).toBe(31n);
    },
  );

  test.each(lineMethods)(
    '%s late product refusal rolls back header create edit delete and multi-hop totals',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [
          orderRow({ state: 'sale', amountTotal: 100 }),
          orderRow({ id: 20n, amountTotal: 200 }),
          orderRow({ id: 30n, amountTotal: 0 }),
        ],
        saleOrderLine: [
          lineRow(11n, 10n),
          lineRow(21n, 20n),
          lineRow(22n, 20n, { displayType: 'line_note' }),
          lineRow(23n, 20n, { qtyDelivered: 1 }),
        ],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(
          prisma,
          [
            [1, 21, { price_unit: 25, order_id: 30 }],
            [2, 22, 0],
            [0, 0, { product_id: 31, price_unit: 15 }],
            [1, 23, { order_id: 30 }],
            [4, 23, 0],
            [1, 23, { product_id: 31 }],
          ],
          method,
          [10],
          { note: 'ROLLBACK', locked: false },
        ),
      ).rejects.toThrow(refusal);
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s same current product after earlier edit and move stays valid',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'cancel' }), orderRow({ id: 20n, amountTotal: 100 })],
        saleOrderLine: [lineRow(21n, 20n)],
      });
      await saveLines(
        prisma,
        [
          [1, 21, { product_id: 31 }],
          [4, 21, 0],
          [1, 21, { product_id: [31, 'Same'] }],
        ],
        method,
      );
      expect(state.saleOrderLine[0]).toMatchObject({ productId: 31n, orderId: 10n });
      expect(state.saleOrder.map((row) => row.amountTotal)).toEqual([100, 0]);
    },
  );
  test.each(['create', 'web_save'] as const)(
    '%s creation commands cannot bypass an existing line guard',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'cancel', amountTotal: 100 })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      const before = structuredClone(state);
      const values = {
        ...header,
        order_line: [
          [0, 0, { product_id: 31 }],
          [1, 11, { product_id: 31 }],
        ],
      };
      await expect(
        callModel(
          prisma,
          {
            model: 'sale.order',
            method,
            args: method === 'create' ? [values] : [[], values],
            kwargs: { specification: {} },
          },
          sessionUser,
        ),
      ).rejects.toThrow(refusal);
      expect(state).toEqual(before);
    },
  );
});
