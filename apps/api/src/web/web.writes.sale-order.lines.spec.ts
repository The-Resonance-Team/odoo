import { describe, expect, test } from 'bun:test';

import {
  displayTypes,
  lineMethods,
  removals,
  saveLines,
} from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, writePrisma } from './web.sale-order.spec-support';

const commands = lineMethods.flatMap((method) =>
  removals.map((command) => [method, command] as const),
);
const allowed = commands.flatMap(([method, command]) =>
  ['draft', 'sent', 'cancel'].map((state) => [method, command, state] as const),
);
const displays = commands.flatMap(([method, command]) =>
  displayTypes.map((type) => [method, command, type] as const),
);

describe('sale order line source deletion predicate', () => {
  test.each(commands)('%s protects confirmed ordinary line from %j', async (method, command) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [lineRow(11n, 10n, { state: 'draft' })],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [command], method, [10], { note: 'ROLLBACK' })).rejects.toThrow(
      'Once a sales order is confirmed',
    );
    expect(state).toEqual(before);
  });

  test.each(allowed)('%s permits %j in %s', async (method, command, state) => {
    const { prisma, state: db } = writePrisma({
      saleOrder: [orderRow({ state })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    await saveLines(prisma, [command], method);
    expect(db.saleOrderLine).toEqual([]);
    expect(db.saleOrder[0]?.amountTotal).toBe(0);
  });

  test.each(displays)(
    '%s permits %j for %s on confirmed order',
    async (method, command, displayType) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [lineRow(11n, 10n, { displayType })],
      });
      await saveLines(prisma, [command], method);
      expect(state.saleOrderLine).toEqual([]);
    },
  );

  test.each(commands)('%s permits uninvoiced down payment for %j', async (method, command) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [
        lineRow(11n, 10n, { isDownpayment: true, qtyInvoiced: 99, invoiceStatus: 'invoiced' }),
      ],
    });
    await saveLines(prisma, [command], method);
    expect(state.saleOrderLine).toEqual([]);
  });

  test.each(commands)(
    '%s protects down payment with any invoice link from %j',
    async (method, command) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [
          lineRow(11n, 10n, {
            isDownpayment: true,
            qtyInvoiced: 0,
            saleOrderLineInvoices: [
              { invoiceLineId: 55n, invoiceLine: { move: { state: 'cancel' } } },
            ],
          }),
        ],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [command], method)).rejects.toThrow(
        'Once a sales order is confirmed',
      );
      expect(state).toEqual(before);
    },
  );

  test.each(['draft', 'cancel'])(
    'invoice link to %s move counts regardless of invoiced status',
    async (invoiceState) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [
          lineRow(11n, 10n, {
            isDownpayment: true,
            qtyInvoiced: 0,
            invoiceStatus: 'no',
            saleOrderLineInvoices: [
              { invoiceLineId: 55n, invoiceLine: { move: { state: invoiceState } } },
            ],
          }),
        ],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[2, 11, 0]], 'web_save')).rejects.toThrow(
        'Once a sales order',
      );
      expect(state).toEqual(before);
    },
  );
});
