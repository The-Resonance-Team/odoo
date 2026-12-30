import { BadRequestException, ForbiddenException } from '@nestjs/common';
import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { header, lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';
import { saleOrderFields } from './web.writes.sale-order';

const declaredStates = (saleOrderFields.state.selection ?? []).map(([value]) => value);
const deletableStates = ['draft', 'cancel'];
const protectedStates = ['sent', 'sale'];
const odooMessage =
  'You can not delete a sent quotation or a confirmed sales order. You must first cancel it.';

const protectedCases = protectedStates.flatMap((state) =>
  (['unlink', 'web_unlink'] as const).map((method) => [state, method] as const),
);

describe('sale.order parent deletion guards', () => {
  test('the state matrix covers every declared sale.order selection', () => {
    expect(declaredStates).toEqual(['draft', 'sent', 'sale', 'cancel']);
    expect([...deletableStates, ...protectedStates].sort()).toEqual([...declaredStates].sort());
  });

  test.each(deletableStates)(
    '%s order deletes via unlink and web_unlink, cascading only its own lines',
    async (state) => {
      const { prisma, state: db } = writePrisma({
        saleOrder: [
          orderRow({ id: 10n, state }),
          orderRow({ id: 20n, state }),
          orderRow({ id: 30n, state: 'sent' }),
        ],
        saleOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n), lineRow(31n, 30n)],
      });
      expect(
        await callModel(
          prisma,
          { model: 'sale.order', method: 'unlink', args: [[10]] },
          sessionUser,
        ),
      ).toBe(true);
      expect(
        await callModel(
          prisma,
          { model: 'sale.order', method: 'web_unlink', args: [[20]] },
          sessionUser,
        ),
      ).toBe(true);
      expect(db.saleOrder.map((row) => row.id)).toEqual([30n]);
      expect(db.saleOrderLine.map((row) => row.id)).toEqual([31n]);
    },
  );

  test.each(protectedCases)(
    '%s order rejects %s with the Odoo message and no deletion',
    async (state, method) => {
      const { prisma, state: db } = writePrisma({
        saleOrder: [orderRow({ id: 10n, state })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      const ordersBefore = structuredClone(db.saleOrder);
      const linesBefore = structuredClone(db.saleOrderLine);
      const error = await callModel(
        prisma,
        { model: 'sale.order', method, args: [[10]] },
        sessionUser,
      ).catch((caught: unknown) => caught);
      expect(error).toBeInstanceOf(BadRequestException);
      expect((error as BadRequestException).getStatus()).toBe(400);
      expect((error as BadRequestException).message).toContain(odooMessage);
      expect(db.saleOrder).toEqual(ordersBefore);
      expect(db.saleOrderLine).toEqual(linesBefore);
    },
  );

  test.each(['unlink', 'web_unlink'] as const)(
    'a mixed valid/protected batch rejects %s before deleting any parent or line',
    async (method) => {
      const { prisma, state: db } = writePrisma({
        saleOrder: [
          orderRow({ id: 10n, state: 'draft' }),
          orderRow({ id: 20n, state: 'sale' }),
          orderRow({ id: 30n, state: 'cancel' }),
        ],
        saleOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n), lineRow(31n, 30n)],
      });
      const ordersBefore = structuredClone(db.saleOrder);
      const linesBefore = structuredClone(db.saleOrderLine);
      await expect(
        callModel(prisma, { model: 'sale.order', method, args: [[10, 20, 30]] }, sessionUser),
      ).rejects.toThrow(odooMessage);
      expect(db.saleOrder).toEqual(ordersBefore);
      expect(db.saleOrderLine).toEqual(linesBefore);
    },
  );

  test.each(['unlink', 'web_unlink'] as const)(
    'missing ids and null or unknown stored states fail closed on %s',
    async (method) => {
      const { prisma, state: db } = writePrisma({
        saleOrder: [
          orderRow({ id: 10n, state: 'draft' }),
          orderRow({ id: 20n, state: null }),
          orderRow({ id: 30n, state: 'shipped' }),
        ],
        saleOrderLine: [lineRow(11n, 10n), lineRow(21n, 20n), lineRow(31n, 30n)],
      });
      const ordersBefore = structuredClone(db.saleOrder);
      const linesBefore = structuredClone(db.saleOrderLine);
      await expect(
        callModel(prisma, { model: 'sale.order', method, args: [[999]] }, sessionUser),
      ).rejects.toThrow('sale.order record 999 not found');
      await expect(
        callModel(prisma, { model: 'sale.order', method, args: [[10, 999]] }, sessionUser),
      ).rejects.toThrow('sale.order record 999 not found');
      await Promise.all(
        [20, 30].map((id) =>
          expect(
            callModel(prisma, { model: 'sale.order', method, args: [[10, id]] }, sessionUser),
          ).rejects.toThrow(odooMessage),
        ),
      );
      expect(db.saleOrder).toEqual(ordersBefore);
      expect(db.saleOrderLine).toEqual(linesBefore);
    },
  );

  test('empty id lists are a no-op and duplicate valid ids are not falsely rejected', async () => {
    const { prisma, state: db } = writePrisma({
      saleOrder: [orderRow({ id: 10n, state: 'cancel' })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    expect(
      await callModel(prisma, { model: 'sale.order', method: 'unlink', args: [[]] }, sessionUser),
    ).toBe(true);
    expect(
      await callModel(
        prisma,
        { model: 'sale.order', method: 'web_unlink', args: [[]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.saleOrder).toHaveLength(1);
    expect(
      await callModel(
        prisma,
        { model: 'sale.order', method: 'unlink', args: [[10, 10]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.saleOrder).toHaveLength(0);
    expect(db.saleOrderLine).toHaveLength(0);
  });

  test('header writes, create defaults and anonymous refusal do not regress', async () => {
    const { prisma, state: db } = writePrisma({ saleOrder: [orderRow()] });
    expect(
      await callModel(
        prisma,
        { model: 'sale.order', method: 'create', args: [header] },
        sessionUser,
      ),
    ).toBe(100);
    expect(db.saleOrder.find((row) => row.id === 100n)).toMatchObject({ state: 'draft' });
    expect(
      await callModel(
        prisma,
        { model: 'sale.order', method: 'write', args: [[10], { note: 'EDIT' }] },
        sessionUser,
      ),
    ).toBe(true);
    expect(db.saleOrder.find((row) => row.id === 10n)?.note).toBe('EDIT');
    const error = await callModel(prisma, {
      model: 'sale.order',
      method: 'unlink',
      args: [[10]],
    }).catch((caught: unknown) => caught);
    expect(error).toBeInstanceOf(ForbiddenException);
    expect((error as ForbiddenException).getStatus()).toBe(403);
    await expect(
      callModel(prisma, { model: 'sale.order', method: 'web_unlink', args: [[10]] }),
    ).rejects.toThrow('write access requires an authenticated session');
    expect(db.saleOrder).toHaveLength(2);
  });
});
