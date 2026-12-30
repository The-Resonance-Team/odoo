import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { analyticLine, lineMethods, saveLines } from './web.sale-order.lines.spec-support';
import { lineRow, orderRow, sessionUser, writePrisma } from './web.sale-order.spec-support';
import {
  writePrisma as purchaseDb,
  orderRow as purchaseOrder,
  lineRow as purchaseLine,
} from './web.purchase-order.spec-support';
import {
  writePrisma as accountDb,
  moveRow,
  lineRow as accountLine,
} from './web.account-move.spec-support';
import { writePrisma as partnerDb } from './web.x2many.spec-support';

const forged = {
  uid: 1,
  groups: ['base.group_system'],
  state: 'draft',
  display_type: 'line_note',
  is_downpayment: true,
  invoice_lines: [],
  analytic_line_ids: [1],
  qty_delivered: 0,
  from_services_and_material: true,
};

describe('sales business context never supplies identity or stored authority', () => {
  test.each(lineMethods)(
    '%s forged kwargs uid cannot authenticate anonymous call',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      const before = structuredClone(state);
      await expect(
        callModel(prisma, {
          model: 'sale.order',
          method,
          args: [[10], { order_line: [[2, 11, 0]] }],
          kwargs: { uid: 1, context: forged, specification: {} },
        }),
      ).rejects.toThrow('write access requires an authenticated session');
      expect(state).toEqual(before);
    },
  );

  test.each(lineMethods)(
    '%s context fields cannot replace stored business data',
    async (method) => {
      const { prisma, state } = writePrisma({
        saleOrder: [orderRow({ state: 'sale' })],
        saleOrderLine: [lineRow(11n, 10n)],
      });
      const before = structuredClone(state);
      await expect(saveLines(prisma, [[2, 11, 0]], method, [10], {}, forged)).rejects.toThrow(
        'Once a sales order',
      );
      expect(state).toEqual(before);
    },
  );

  test.each([
    'is_downpayment',
    'invoice_lines',
    'analytic_line_ids',
    'qty_delivered',
    'state',
    'context',
  ])('line command cannot write authority field %s', async (field) => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [lineRow(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(saveLines(prisma, [[1, 11, { [field]: false }]], 'web_save')).rejects.toThrow();
    expect(state).toEqual(before);
  });

  test.each(['create', 'write', 'unlink', 'web_unlink', 'web_save'])(
    'direct sale.order.line %s stays read-only',
    async (method) => {
      const { prisma } = writePrisma();
      await expect(
        callModel(
          prisma,
          { model: 'sale.order.line', method, args: [[11], {}], kwargs: { context: forged } },
          sessionUser,
        ),
      ).rejects.toThrow('read-only');
    },
  );

  test('business context does not leak from one request to the next', async () => {
    const { prisma, state } = writePrisma({
      saleOrder: [orderRow({ state: 'sale' })],
      saleOrderLine: [11n, 12n].map((id) =>
        lineRow(id, 10n, {
          productUomQty: 0,
          qtyDelivered: 2,
          accountAnalyticLineSales: [analyticLine(2)],
        }),
      ),
    });
    await saveLines(prisma, [[2, 11, 0]], 'write', [10], {}, { from_services_and_material: true });
    await expect(saveLines(prisma, [[2, 12, 0]], 'web_save')).rejects.toThrow('Once a sales order');
    expect(state.saleOrderLine.map((row) => row.id)).toEqual([12n]);
  });

  test.each(lineMethods)('%s context retains purchase line and parent guards', async (method) => {
    const { prisma, state } = purchaseDb({
      purchaseOrder: [purchaseOrder({ state: 'purchase' })],
      purchaseOrderLine: [purchaseLine(11n, 10n)],
    });
    const before = structuredClone(state);
    await expect(
      callModel(
        prisma,
        {
          model: 'purchase.order',
          method,
          args: [[10], { order_line: [[2, 11, 0]] }],
          kwargs: { context: forged, specification: {} },
        },
        sessionUser,
      ),
    ).rejects.toThrow('Cannot delete a purchase order line');
    await expect(
      callModel(
        prisma,
        { model: 'purchase.order', method: 'unlink', args: [[10]], kwargs: { context: forged } },
        sessionUser,
      ),
    ).rejects.toThrow('cancel it first');
    expect(state).toEqual(before);
  });

  test.each(lineMethods)('%s context retains posted accounting owner guard', async (method) => {
    const { prisma, state } = accountDb({
      accountMove: [moveRow(), moveRow({ id: 20n, state: 'posted' })],
      accountMoveLine: [accountLine(21n, 20n)],
    });
    const before = structuredClone(state);
    await expect(
      callModel(
        prisma,
        {
          model: 'account.move',
          method,
          args: [[10], { line_ids: [[2, 21, 0]] }],
          kwargs: { context: forged, specification: {} },
        },
        sessionUser,
      ),
    ).rejects.toThrow('posted_move_immutable');
    expect(state).toEqual(before);
  });

  test.each(lineMethods)(
    '%s context leaves partner noncascade unlink behavior intact',
    async (method) => {
      const { prisma, state } = partnerDb({
        partner: [
          { id: 10n, name: 'Parent', parentId: null, parent: null },
          { id: 11n, name: 'Child', parentId: 10n, parent: null },
        ],
      });
      await callModel(
        prisma,
        {
          model: 'res.partner',
          method,
          args: [[10], { child_ids: [[3, 11, 0]] }],
          kwargs: { context: forged, specification: {} },
        },
        sessionUser,
      );
      expect(state.partner).toHaveLength(2);
      expect(state.partner.find((row) => row.id === 11n)?.parentId).toBeNull();
    },
  );

  test('context cannot bypass the existing sales parent unlink guard', async () => {
    const { prisma } = writePrisma({ saleOrder: [orderRow({ state: 'sale' })] });
    await expect(
      callModel(
        prisma,
        { model: 'sale.order', method: 'unlink', args: [[10]], kwargs: { context: forged } },
        sessionUser,
      ),
    ).rejects.toThrow('You can not delete');
  });
});
