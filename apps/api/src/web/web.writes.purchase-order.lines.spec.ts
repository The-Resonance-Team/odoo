import { BadRequestException } from '@nestjs/common';
import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  displayTypes,
  lineMethods,
  removals,
  saveLines,
} from './web.purchase-order.lines.spec-support';
import { lineRow, orderRow, sessionUser, writePrisma } from './web.purchase-order.spec-support';

const commandCases = lineMethods.flatMap((method) =>
  removals.map(([label, command]) => [method, label, command] as const),
);
const allowedCases = commandCases.flatMap(([method, label, command]) =>
  ['draft', 'sent', 'to approve', 'cancel'].map(
    (state) => [method, label, command, state] as const,
  ),
);
const displayCases = commandCases.flatMap(([method, label, command]) =>
  displayTypes.map((type) => [method, label, command, type] as const),
);

describe('purchase.order order_line deletion safety', () => {
  test('DELETE(2) rejects a product line on a stored purchase order and rolls back the header', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow({ state: 'purchase' })],
      purchaseOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    const error = await callModel(
      prisma,
      {
        model: 'purchase.order',
        method: 'write',
        args: [[10], { note: 'must roll back', order_line: [[2, 11, 0]] }],
      },
      sessionUser,
    ).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(BadRequestException);
    expect((error as BadRequestException).getStatus()).toBe(400);
    expect((error as BadRequestException).message).toContain('Cannot delete a purchase order line');
    expect(state).toEqual(before);
  });

  test.each(commandCases)(
    '%s blocks %s for a purchase product line',
    async (method, _label, command) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' })],
        purchaseOrderLine: [lineRow(11n, 10n, { state: 'draft' })],
      });
      const before = structuredClone(state);
      await expect(
        saveLines(prisma, [command], method, [10], { note: 'ROLLBACK' }),
      ).rejects.toThrow('Cannot delete a purchase order line');
      expect(state).toEqual(before);
    },
  );

  test.each(allowedCases)(
    '%s allows %s for a normal line in %s',
    async (method, _label, command, state) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [orderRow({ state })],
        purchaseOrderLine: [lineRow(11n, 10n)],
      });
      const result = await saveLines(prisma, [command], method);
      expect(db.purchaseOrderLine).toEqual([]);
      expect(db.purchaseOrder[0]?.amountTotal).toBe(0);
      expect(result).toEqual(
        method === 'write'
          ? true
          : [{ id: 10, name: 'P00010', note: false, amount_total: 0, order_line: [] }],
      );
    },
  );

  test.each(displayCases)(
    '%s allows %s for purchase display type %s',
    async (method, _label, command, type) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' })],
        purchaseOrderLine: [lineRow(11n, 10n, { displayType: type })],
      });
      await saveLines(prisma, [command], method);
      expect(state.purchaseOrderLine).toEqual([]);
      expect(state.purchaseOrder[0]?.amountTotal).toBe(0);
    },
  );

  test.each([2, 3])(
    'command %s checks a foreign explicit target owner, not the outer order',
    async (opcode) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow(), orderRow({ id: 20n, state: 'purchase' })],
        purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n, { state: 'draft' })],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[opcode, 21, 0]])).rejects.toThrow('Cannot delete');
      expect(state).toEqual(before);
    },
  );

  test.each([2, 3])(
    'command %s may delete a foreign draft line from an outer purchase write',
    async (opcode) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow({ state: 'purchase' }), orderRow({ id: 20n })],
        purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n)],
      });
      await saveLines(prisma, [[opcode, 21, 0]], 'web_save');
      expect(state.purchaseOrderLine.map((row) => row.id)).toEqual([11n]);
      expect(state.purchaseOrder.map((row) => row.amountTotal)).toEqual([100, 0]);
    },
  );

  test.each([
    [5, 0, 0],
    [6, 0, [11]],
  ])('command %s rejects mixed selected parents atomically', async (...command) => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow(), orderRow({ id: 20n, state: 'purchase' })],
      purchaseOrderLine: [
        lineRow(11n, 10n),
        lineRow(21n, 20n),
        lineRow(22n, 20n, { displayType: 'line_note' }),
      ],
    });
    const before = structuredClone(state);
    await expect(
      saveLines(prisma, [command], 'web_save', [10, 20], { origin: 'ROLLBACK' }),
    ).rejects.toThrow('Cannot delete');
    expect(state).toEqual(before);
  });

  test.each([2, 3])('missing explicit target on command %s fails closed', async (opcode) => {
    const { prisma, state } = writePrisma({ purchaseOrder: [orderRow()] });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[opcode, 999, 0]])).rejects.toThrow('unknown related record');
    expect(state).toEqual(before);
  });
});

describe('purchase deletion corruption validation, not Odoo parity', () => {
  test.each([null, undefined, 'done', 'unknown'])(
    'stored owner state %s fails closed even for a note',
    async (state) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [orderRow({ state })],
        purchaseOrderLine: [lineRow(11n, 10n, { displayType: 'line_note' })],
      });
      const before = structuredClone(db);
      await expect(saveLines(prisma, [[5, 0, 0]], 'web_save')).rejects.toThrow(
        'owning order state',
      );
      expect(db).toEqual(before);
    },
  );

  test.each([null, undefined, 0n, 999n])('stored owner id %s fails closed', async (orderId) => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [orderRow()],
      purchaseOrderLine: [lineRow(11n, 10n, { orderId })],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[2, 11, 0]])).rejects.toThrow('owning order');
    expect(state).toEqual(before);
  });

  test.each([undefined, 'unknown', 0])(
    'invalid stored display type %s fails closed',
    async (displayType) => {
      const { prisma, state } = writePrisma({
        purchaseOrder: [orderRow()],
        purchaseOrderLine: [lineRow(11n, 10n, { displayType })],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[6, 0, []]])).rejects.toThrow(
        'invalid stored purchase line display_type',
      );
      expect(state).toEqual(before);
    },
  );
});
