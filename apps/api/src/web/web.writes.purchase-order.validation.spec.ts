import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import {
  header,
  lineRow,
  orderRow,
  sessionUser,
  writePrisma,
} from './web.purchase-order.spec-support';

describe('purchase.order generic methods', () => {
  test('copy, unlink/web_unlink, default_get, onchange and archive methods', async () => {
    const { prisma, state } = writePrisma({
      purchaseOrder: [
        orderRow({ state: 'cancel', amountUntaxed: 100, amountTax: 10, amountTotal: 110 }),
      ],
      purchaseOrderLine: [lineRow(11n, 10n)],
    });
    // copy duplicates header fields (not lines) and recomputes empty totals.
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'copy', args: [[10], { partner_ref: 'COPY' }] },
        sessionUser,
      ),
    ).toBe(100);
    expect(state.purchaseOrder.find((row) => row.id === 100n)).toMatchObject({
      name: 'P00010',
      partnerRef: 'COPY',
      state: 'draft',
      priority: '0',
      invoiceStatus: 'no',
      amountUntaxed: 0,
      amountTax: 0,
      amountTotal: 0,
      amountTotalCc: 0,
    });

    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'default_get',
        args: [['name', 'date_order', 'order_line', 'amount_total', 'state', 'priority', 'locked']],
      }),
    ).toEqual({
      name: false,
      date_order: false,
      order_line: [],
      amount_total: 0,
      state: false,
      priority: '0',
      locked: false,
    });

    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'onchange',
        args: [
          [],
          {
            ...header,
            order_line: [[0, 0, { product_qty: 1, price_unit: 10 }]],
            amount_total: 999,
          },
          ['name'],
          { name: {}, order_line: {} },
        ],
      }),
    ).toEqual({
      value: {
        name: 'P00099',
        date_order: '2026-04-01 09:00:00',
        partner_id: 5,
        company_id: 1,
        currency_id: 2,
      },
      warning: false,
    });

    // Odoo 20 purchase.order has no active field; the generic archive methods
    // refuse it with a 400 naming the missing field.
    for (const method of ['action_archive', 'action_unarchive', 'toggle_active']) {
      // eslint-disable-next-line no-await-in-loop -- each method tested in order
      await expect(
        callModel(prisma, { model: 'purchase.order', method, args: [[10]] }, sessionUser),
      ).rejects.toThrow('purchase.order has no field active');
    }

    // Create defaults to draft; arrange a stored cancelled fixture before deleting.
    expect(state.purchaseOrder.find((row) => row.id === 100n)?.state).toBe('draft');
    state.purchaseOrder.find((row) => row.id === 100n)!.state = 'cancel';
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'web_unlink', args: [[100]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.purchaseOrder.some((row) => row.id === 100n)).toBe(false);
    expect(
      await callModel(
        prisma,
        { model: 'purchase.order', method: 'unlink', args: [[10]] },
        sessionUser,
      ),
    ).toBe(true);
    expect(state.purchaseOrder).toHaveLength(0);
    expect(state.purchaseOrderLine).toHaveLength(0);
  });

  test('write session policy and anonymous access', async () => {
    const { prisma } = writePrisma({ purchaseOrder: [orderRow()] });
    await expect(
      callModel(prisma, { model: 'purchase.order', method: 'write', args: [[10], { note: 'x' }] }),
    ).rejects.toThrow('write access requires an authenticated session');
  });
});

describe('purchase.order validation and rollback', () => {
  test('rejects unknown fields, computed fields, bad dates and null required values', async () => {
    const { prisma } = writePrisma();
    await expect(
      callModel(
        prisma,
        { model: 'purchase.order', method: 'create', args: [{ ...header, nope: 1 }] },
        sessionUser,
      ),
    ).rejects.toThrow('purchase.order has no field nope');
    await expect(
      callModel(
        prisma,
        { model: 'purchase.order', method: 'create', args: [{ ...header, amount_total: 1 }] },
        sessionUser,
      ),
    ).rejects.toThrow('is not writable by the rewrite model API');
    await expect(
      callModel(
        prisma,
        { model: 'purchase.order', method: 'create', args: [{ ...header, state: 'purchase' }] },
        sessionUser,
      ),
    ).rejects.toThrow('is not writable by the rewrite model API');
    await expect(
      callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'write',
          args: [[10], { date_approve: '2026-01-01 00:00:00' }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('is not writable by the rewrite model API');
    await expect(
      callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'create',
          args: [{ ...header, date_order: '2026-02-30 10:00:00' }],
        },
        sessionUser,
      ),
    ).rejects.toThrow('is not a valid datetime');
    await expect(
      callModel(
        prisma,
        { model: 'purchase.order', method: 'write', args: [[10], { partner_id: false }] },
        sessionUser,
      ),
    ).rejects.toThrow('purchase.order.partner_id is required');
    await expect(
      callModel(
        prisma,
        { model: 'purchase.order', method: 'write', args: [[10], { currency_id: false }] },
        sessionUser,
      ),
    ).rejects.toThrow('purchase.order.currency_id is required');
    await expect(
      callModel(
        prisma,
        { model: 'purchase.order', method: 'write', args: [[10], { date_planned: '30/02/2026' }] },
        sessionUser,
      ),
    ).rejects.toThrow('YYYY-MM-DD HH:MM:SS');
  });

  test('rejects malformed line commands, unknown line fields, bad values and unknown ids', async () => {
    const { prisma } = writePrisma({ purchaseOrderLine: [lineRow(11n, null)] });
    const cases: unknown[] = [
      [[0, 0, { product_qty: 1, price_unit: 'free' }]],
      [[0, 0, { product_qty: 1, price_unit: 10, no_such_field: 1 }]],
      [[0, 0, { product_qty: 1, price_unit: 10, price_subtotal: 10 }]],
      [[0, 0, { product_qty: 1, price_unit: 10, display_type: 'bogus' }]],
      [[0, 0, { product_qty: 1, price_unit: 10, product_uom_qty: 2 }]],
      [[0, 0, { price_unit: 10 }]],
      [[7, 0, 0]],
      [[1, 999, { name: 'X' }]],
      [[6, 0, [999]]],
      [
        [0, 0, { product_qty: 1, price_unit: 10 }],
        [2, 999, 0],
      ],
    ];
    for (const commands of cases) {
      // eslint-disable-next-line no-await-in-loop -- each case validates before SQL
      await expect(
        callModel(
          prisma,
          {
            model: 'purchase.order',
            method: 'create',
            args: [{ ...header, order_line: commands }],
          },
          sessionUser,
        ),
      ).rejects.toThrow();
    }
    await expect(
      callModel(prisma, {
        model: 'purchase.order.line',
        method: 'write',
        args: [[11], { name: 'X' }],
      }),
    ).rejects.toThrow('purchase.order.line is read-only');
  });

  test('a failure after SQL rolls back the header and all line commands', async () => {
    const { prisma, state } = writePrisma({
      onLineUpdate: (args) => {
        if (args.where.id === 101n) throw new Error('simulated DB constraint failure');
      },
    });
    await expect(
      callModel(
        prisma,
        {
          model: 'purchase.order',
          method: 'create',
          args: [
            {
              ...header,
              order_line: [[0, 0, { name: 'First', product_qty: 1, price_unit: 50 }]],
            },
          ],
        },
        sessionUser,
      ),
    ).rejects.toThrow('simulated DB constraint failure');
    expect(state.purchaseOrder).toHaveLength(0);
    expect(state.purchaseOrderLine).toHaveLength(0);
  });
});
