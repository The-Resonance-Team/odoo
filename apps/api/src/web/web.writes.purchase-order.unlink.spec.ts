import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  header,
  lineRow,
  orderRow,
  sessionUser,
  writePrisma,
} from './web.purchase-order.spec-support';
import { purchaseOrderFields } from './web.writes.purchase-order';

const declaredStates = (purchaseOrderFields.state.selection ?? []).map(([value]) => value);
const deletableStates = ['cancel'];
const protectedStates = ['draft', 'sent', 'to approve', 'purchase'];
const odooMessage = 'In order to delete a purchase order, you must cancel it first.';

const protectedCases = protectedStates.flatMap((state) =>
  (['unlink', 'web_unlink'] as const).map((method) => [state, method] as const),
);
const invalidStateCases = [null, 'shipped'].flatMap((state) =>
  (['unlink', 'web_unlink'] as const).map((method) => [state, method] as const),
);

describe('purchase.order parent deletion guards', () => {
  test('the state matrix covers every declared purchase.order selection', () => {
    expect(declaredStates).toEqual(['draft', 'sent', 'to approve', 'purchase', 'cancel']);
    expect([...deletableStates, ...protectedStates].sort()).toEqual([...declaredStates].sort());
  });

  test.each(deletableStates)(
    '%s order deletes via unlink and web_unlink, cascading only its own lines',
    async (state) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [
          orderRow({ id: 10n, state }),
          orderRow({ id: 20n, state }),
          orderRow({ id: 30n, state: 'draft' }),
        ],
        purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n), lineRow(31n, 30n)],
      });
      expect(
        await callModel(
          prisma,
          { model: 'purchase.order', method: 'unlink', args: [[10]] },
          sessionUser,
        ),
      ).toBe(true);
      expect(
        await callModel(
          prisma,
          { model: 'purchase.order', method: 'web_unlink', args: [[20]] },
          sessionUser,
        ),
      ).toBe(true);
      expect(db.purchaseOrder.map((row) => row.id)).toEqual([30n]);
      expect(db.purchaseOrderLine.map((row) => row.id)).toEqual([31n]);
    },
  );

  test.each(protectedCases)(
    '%s order rejects %s with the Odoo message and no deletion',
    async (state, method) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [orderRow({ id: 10n, state })],
        purchaseOrderLine: [lineRow(11n, 10n)],
      });
      const ordersBefore = structuredClone(db.purchaseOrder);
      const linesBefore = structuredClone(db.purchaseOrderLine);
      const error = await callModel(
        prisma,
        { model: 'purchase.order', method, args: [[10]] },
        sessionUser,
      ).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getStatus()).toBe(400);
      expect((error as BadRequestException).message).toContain(odooMessage);
      expect(db.purchaseOrder).toEqual(ordersBefore);
      expect(db.purchaseOrderLine).toEqual(linesBefore);
    },
  );

  test.each(['unlink', 'web_unlink'] as const)(
    'a mixed valid/protected batch rejects %s before deleting any parent or line',
    async (method) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [
          orderRow({ id: 10n, state: 'cancel' }),
          orderRow({ id: 20n, state: 'purchase' }),
          orderRow({ id: 30n, state: 'cancel' }),
        ],
        purchaseOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n), lineRow(31n, 30n)],
      });
      const ordersBefore = structuredClone(db.purchaseOrder);
      const linesBefore = structuredClone(db.purchaseOrderLine);
      await expect(
        callModel(prisma, { model: 'purchase.order', method, args: [[10, 20, 30]] }, sessionUser),
      ).rejects.toThrow(odooMessage);
      expect(db.purchaseOrder).toEqual(ordersBefore);
      expect(db.purchaseOrderLine).toEqual(linesBefore);
    },
  );

  test.each(invalidStateCases)(
    'stored state %s rejects %s and leaves the parent and line untouched',
    async (state, method) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [orderRow({ id: 10n, state })],
        purchaseOrderLine: [lineRow(11n, 10n)],
      });
      const ordersBefore = structuredClone(db.purchaseOrder);
      const linesBefore = structuredClone(db.purchaseOrderLine);
      await expect(
        callModel(prisma, { model: 'purchase.order', method, args: [[10]] }, sessionUser),
      ).rejects.toThrow(odooMessage);
      expect(db.purchaseOrder).toEqual(ordersBefore);
      expect(db.purchaseOrderLine).toEqual(linesBefore);
    },
  );

  test.each(['unlink', 'web_unlink'] as const)(
    'a missing target or a mixed valid/missing batch fails closed on %s',
    async (method) => {
      const { prisma, state: db } = writePrisma({
        purchaseOrder: [orderRow({ id: 10n, state: 'cancel' })],
        purchaseOrderLine: [lineRow(11n, 10n)],
      });
      const ordersBefore = structuredClone(db.purchaseOrder);
      const linesBefore = structuredClone(db.purchaseOrderLine);
      await expect(
        callModel(prisma, { model: 'purchase.order', method, args: [[999]] }, sessionUser),
      ).rejects.toThrow('purchase.order record 999 not found');
      await expect(
        callModel(prisma, { model: 'purchase.order', method, args: [[10, 999]] }, sessionUser),
      ).rejects.toThrow('purchase.order record 999 not found');
      expect(db.purchaseOrder).toEqual(ordersBefore);
      expect(db.purchaseOrderLine).toEqual(linesBefore);
    },
  );

  test('empty id lists are a no-op and duplicate cancelled ids are not falsely rejected', async () => {
    const { prisma, state: db } = writePrisma({
      purchaseOrder: [orderRow({ id: 10n, state: 'cancel' })],
      purchaseOrderLine: [lineRow(11n, 10n)],
    });
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'unlink', args: [[]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'web_unlink', args: [[]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.purchaseOrder).toHaveLength(1);
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'unlink', args: [[10, 10]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.purchaseOrder).toHaveLength(0);
    expect(db.purchaseOrderLine).toHaveLength(0);
  });

  test('create still defaults to draft and anonymous deletion is refused', async () => {
    const { prisma, state: db } = writePrisma({
      purchaseOrder: [orderRow({ id: 10n, state: 'cancel' })],
    });
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'create', args: [header] },
        sessionUser,
      ),
    ).toBe(100);
    expect(db.purchaseOrder.find((row) => row.id === 100n)).toMatchObject({ state: 'draft' });
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'write', args: [[10], { note: 'EDIT' }] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.purchaseOrder.find((row) => row.id === 10n)?.note).toBe('EDIT');
    const error = await callModel(prisma, {
      model: 'purchase.order',
      method: 'unlink',
      args: [[10]],
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getStatus()).toBe(403);
    await expect(
      callModel(prisma, { model: 'purchase.order', method: 'web_unlink', args: [[10]] }),
    ).rejects.toThrow('write access requires an authenticated session');
    expect(db.purchaseOrder).toHaveLength(2);
  });
});
