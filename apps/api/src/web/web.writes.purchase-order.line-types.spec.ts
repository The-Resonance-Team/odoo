import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  displayTypes,
  lineMethods,
  orderStates,
  saveLines,
} from './web.purchase-order.lines.spec-support';
import { lineRow, orderRow, sessionUser, writePrisma } from './web.purchase-order.spec-support';

const changes = [
  [null, 'line_note'],
  ['line_note', false],
  ['line_note', null],
  ['line_section', 'line_note'],
  ['line_subsection', 'line_section'],
] as const;
const sameTypes = [
  [null, false],
  [null, null],
  ...displayTypes.map((type) => [type, type] as const),
] as const;
const stateMethods = orderStates.flatMap((state) =>
  lineMethods.map((method) => [state, method] as const),
);
const changeCases = stateMethods.flatMap(([state, method]) =>
  changes.map(([stored, value]) => [state, method, stored, value] as const),
);
const sameCases = stateMethods.flatMap(([state, method]) =>
  sameTypes.map(([stored, value]) => [state, method, stored, value] as const),
);

describe('purchase.order order_line display_type', () => {
  test('product-to-note then DELETE cannot bypass protection and rolls back earlier changes', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ state: 'purchase' })],
      purchaseOrderLine: [lineRow(11n, 10n), lineRow(12n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'write',
          args: [
            [10],
            {
              note: 'must roll back',
              order_line: [
                [1, 12, { name: 'must roll back too' }],
                [1, 11, { display_type: 'line_note' }],
                [2, 11, 0],
              ],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('You cannot change the type of a purchase order line');
    expect(state).toEqual(before);
  });

  test.each([false, null])('unchanged product type %s normalizes to stored null', async (value) => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ state: 'purchase' })],
      purchaseOrderLine: [lineRow(11n, 10n)],
    });
    expect(
      await callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'write',
          args: [[10], { order_line: [[1, 11, { display_type: value, name: 'Updated' }]] }],
        },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.purchaseOrderLine[0]).toMatchObject({ displayType: null, name: 'Updated' });
  });

  test.each(changeCases)(
    '%s %s refuses type change %s to %s',
    async (state, method, stored, value) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [orderRow({ state })],
        purchaseOrderLine: [lineRow(11n, 10n, { displayType: stored })],
      });
      const before = structuredClone(db);
      await expect(saveLines(prisma, [[1, 11, { display_type: value }]], method)).rejects.toThrow(
        'You cannot change the type of a purchase order line',
      );
      expect(db).toEqual(before);
    },
  );

  test.each(sameCases)(
    '%s %s permits unchanged type %s as %s',
    async (state, method, stored, value) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [orderRow({ state })],
        purchaseOrderLine: [lineRow(11n, 10n, { displayType: stored })],
      });
      await saveLines(prisma, [[1, 11, { display_type: value, name: 'UNCHANGED TYPE' }]], method);
      expect(db.purchaseOrderLine[0]).toMatchObject({
        displayType: stored,
        name: 'UNCHANGED TYPE',
      });
    },
  );

  test.each([false, null])('CREATE accepts normalized product type %s', async (display_type) => {
    const { prisma, state } = writePrisma({ purchaseOrder: [orderRow({ state: 'purchase' })] });
    const result = await saveLines(
      prisma,
      [[0, 0, { product_qty: 2, price_unit: 10, display_type }]],
      'web_save',
    );
    expect(state.purchaseOrderLine[0]).toMatchObject({ orderId: 10n, displayType: null });
    expect(result).toMatchObject([{ id: 10, order_line: [100], amount_total: 20 }]);
  });

  test.each([undefined, true, '', 'bogus'])(
    'invalid input type %s remains rejected',
    async (display_type) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow()],
        purchaseOrderLine: [lineRow(11n, 10n)],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[1, 11, { display_type }]])).rejects.toThrow('display_type');
      expect(state).toEqual(before);
    },
  );

  test('unrelated purchase line edits remain allowed and recompute totals', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ state: 'purchase' })],
      purchaseOrderLine: [lineRow(11n, 10n)],
    });
    const result = await saveLines(
      prisma,
      [
        [
          1,
          11,
          {
            name: 'Price edit',
            product_qty: 2,
            price_unit: 40,
            discount: 10,
            sequence: 20,
          },
        ],
      ],
      'web_save',
    );
    expect(state.purchaseOrderLine[0]).toMatchObject({
      displayType: null,
      priceSubtotal: 72,
      sequence: 20,
    });
    expect(result).toMatchObject([{ id: 10, amount_total: 72, order_line: [11] }]);
  });

  test.each(['create', 'write', 'unlink'])(
    'direct purchase.order.line %s is still unsupported',
    async (method) => {
      const { prisma } = writePrisma();
      await expect(
        callModel(
          prisma,
          {
            model: 'purchase.order.line',
            method,
            args: [[11], { display_type: 'line_note' }],
          },
          sessionUser,
        ),
      ).rejects.toThrow('purchase.order.line is read-only');
    },
  );
});
