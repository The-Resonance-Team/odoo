import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  lineRow as accountLineRow,
  moveRow,
  sessionUser as accountUser,
  writePrisma as accountPrisma,
} from './web.account-move.spec-support';
import {
  lineRow as saleLineRow,
  orderRow as saleOrderRow,
  sessionUser as saleUser,
  writePrisma as salePrisma,
} from './web.sale-order.spec-support';
import {
  lineRow as purchaseLineRow,
  orderRow as purchaseOrderRow,
  sessionUser as purchaseUser,
  writePrisma as purchasePrisma,
} from './web.purchase-order.spec-support';
import {
  lineRow as pickLineRow,
  pickingRow,
  sessionUser as pickUser,
  writePrisma as pickPrisma,
} from './web.picking.spec-support';

describe('one2many affected-parent sweep', () => {
  test('sale.order reparenting recomputes old and new order totals', async () => {
    const { prisma, state } = salePrisma({
      saleOrder: [saleOrderRow(), saleOrderRow({ id: 20n, amountUntaxed: 100, amountTotal: 100 })],
      saleOrderLine: [saleLineRow(11n, 20n, { priceUnit: 100, productUomQty: 1 })],
    });
    await callModel(
      prisma,
      { model: 'sale.order', method: 'write', args: [[10], { order_line: [[4, 11, 0]] }] },
      saleUser,
    );
    expect(state.saleOrder.find((row) => row.id === 20n)).toMatchObject({
      amountUntaxed: 0,
      amountTotal: 0,
    });
    expect(state.saleOrder.find((row) => row.id === 10n)).toMatchObject({
      amountUntaxed: 100,
      amountTotal: 100,
    });
  });

  test('purchase.order reparenting recomputes old and new order totals', async () => {
    const { prisma, state } = purchasePrisma({
      purchaseOrder: [
        purchaseOrderRow(),
        purchaseOrderRow({ id: 20n, amountUntaxed: 80, amountTotal: 80 }),
      ],
      purchaseOrderLine: [purchaseLineRow(11n, 20n, { priceUnit: 80, productQty: 1 })],
    });
    await callModel(
      prisma,
      { model: 'purchase.order', method: 'write', args: [[10], { order_line: [[4, 11, 0]] }] },
      purchaseUser,
    );
    expect(state.purchaseOrder.find((row) => row.id === 20n)).toMatchObject({
      amountUntaxed: 0,
      amountTotal: 0,
    });
    expect(state.purchaseOrder.find((row) => row.id === 10n)).toMatchObject({
      amountUntaxed: 80,
      amountTotal: 80,
    });
  });

  test('stock.picking reparenting and later unlink of old parent succeed', async () => {
    const { prisma, state } = pickPrisma({
      stockPicking: [pickingRow(), pickingRow({ id: 20n })],
      stockMoveLine: [pickLineRow(11n, 20n)],
    });
    await callModel(
      prisma,
      { model: 'stock.picking', method: 'write', args: [[10], { move_line_ids: [[4, 11, 0]] }] },
      pickUser,
    );
    expect(state.stockMoveLine[0].pickingId).toBe(10n);
    await callModel(
      prisma,
      { model: 'stock.picking', method: 'write', args: [[20], { move_line_ids: [[5, 0, 0]] }] },
      pickUser,
    );
    expect(state.stockMoveLine[0].pickingId).toBe(10n);
  });
});

describe('multi-parent and repeated account.move commands', () => {
  test('repeated reparenting from different old moves refreshes every parent', async () => {
    const { prisma, state } = accountPrisma({
      accountMove: [
        moveRow({ moveType: 'entry' }),
        moveRow({ id: 20n, moveType: 'entry', amountTotal: 7 }),
        moveRow({ id: 30n, moveType: 'entry', amountTotal: 9 }),
      ],
      accountMoveLine: [
        accountLineRow(11n, 20n, {
          debit: 7,
          balance: 7,
          amountCurrency: 7,
          date: new Date('2026-07-01T00:00:00Z'),
        }),
        accountLineRow(12n, 30n, {
          debit: 9,
          balance: 9,
          amountCurrency: 9,
          ref: 'OLD',
        }),
      ],
    });
    await callModel(
      prisma,
      {
        model: 'account.move',
        method: 'write',
        args: [
          [10],
          {
            line_ids: [
              [4, 11, 0],
              [4, 12, 0],
            ],
          },
        ],
      },
      accountUser,
    );
    expect(state.accountMove.find((move) => move.id === 20n)?.amountTotal).toBe(0);
    expect(state.accountMove.find((move) => move.id === 30n)?.amountTotal).toBe(0);
    expect(state.accountMove.find((move) => move.id === 10n)?.amountTotal).toBe(16);
    expect(state.accountMoveLine.every((line) => line.moveId === 10n)).toBe(true);
    expect(state.accountMoveLine.find((line) => line.id === 11n)?.date).toEqual(
      new Date('2026-04-01T00:00:00Z'),
    );
    expect(state.accountMoveLine.find((line) => line.id === 12n)?.ref).toBe('SO001');
  });

  test('multi-id write updates a line of a third parent and refreshes its totals', async () => {
    const { prisma, state } = accountPrisma({
      accountMove: [
        moveRow({ moveType: 'entry' }),
        moveRow({ id: 20n, moveType: 'entry' }),
        moveRow({ id: 30n, moveType: 'entry', amountTotal: 50 }),
      ],
      accountMoveLine: [accountLineRow(11n, 30n, { debit: 50, balance: 50, amountCurrency: 50 })],
    });
    await callModel(
      prisma,
      {
        model: 'account.move',
        method: 'write',
        args: [[10, 20], { line_ids: [[1, 11, { debit: 12 }]] }],
      },
      accountUser,
    );
    expect(state.accountMove.find((move) => move.id === 30n)?.amountTotal).toBe(50);
    expect(state.accountMoveLine[0]).toMatchObject({ debit: 12, balance: 12 });
  });

  test('a late guard failure rolls back header edits and earlier commands', async () => {
    const { prisma, state } = accountPrisma({
      accountMove: [
        moveRow({ moveType: 'entry' }),
        moveRow({ id: 20n, moveType: 'entry', state: 'posted' }),
      ],
      accountMoveLine: [
        accountLineRow(11n, 10n, { debit: 5, balance: 5, amountCurrency: 5 }),
        accountLineRow(12n, 20n, {
          parentState: 'posted',
          debit: 100,
          balance: 100,
          amountCurrency: 100,
        }),
      ],
    });
    const before = structuredClone(state);
    await expect(
      callModel(
        prisma,
        {
          model: 'account.move',
          method: 'write',
          args: [
            [10],
            {
              ref: 'SHOULD-ROLL-BACK',
              date: '2026-09-01',
              line_ids: [
                [1, 11, { debit: 20 }],
                [1, 12, { debit: 10 }],
              ],
            },
          ],
        },
        accountUser,
      ),
    ).rejects.toThrow('posted_move_immutable');
    expect(state).toEqual(before);
  });
});
