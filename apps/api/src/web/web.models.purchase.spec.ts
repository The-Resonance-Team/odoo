import { describe, expect, test } from 'bun:test';
import { ForbiddenException } from '@nestjs/common';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const orderRow = (overrides: Record<string, unknown> = {}) => ({
  id: 8n,
  name: 'P00008',
  state: 'purchase',
  priority: '0',
  partnerRef: 'VEND-REF',
  dateOrder: new Date('2026-04-01T08:00:00Z'),
  dateApprove: new Date('2026-04-02T09:30:00Z'),
  datePlanned: new Date('2026-04-10T00:00:00Z'),
  origin: 'SO001',
  note: '<p>Terms</p>',
  amountUntaxed: 100,
  amountTax: 10,
  amountTotal: 110,
  invoiceStatus: 'to invoice',
  locked: false,
  partner: { id: 5n, name: 'Azure Interior' },
  company: { id: 1n, name: 'My Company' },
  currency: { id: 2n, code: 'USD' },
  user: { id: 3n, login: 'buyer@example.com', partner: { name: 'Buyer' } },
  ...overrides,
});

// Odoo 20: purchase.order reads through the generic web model surface (minimal).
describe('purchase.order adapter', () => {
  test('read projects the requested header fields with Odoo names', async () => {
    const prisma = prismaWith({ purchaseOrder: { findMany: async () => [orderRow()] } });
    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'read',
        args: [
          [8],
          [
            'name',
            'partner_id',
            'company_id',
            'currency_id',
            'user_id',
            'date_order',
            'amount_total',
            'state',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 8,
        name: 'P00008',
        partner_id: [5, 'Azure Interior'],
        company_id: [1, 'My Company'],
        currency_id: [2, 'USD'],
        user_id: [3, 'Buyer'],
        date_order: '2026-04-01 08:00:00',
        amount_total: 110,
        state: 'purchase',
      },
    ]);
  });

  test('search_read filters by domain and projects fields', async () => {
    const prisma = prismaWith({
      purchaseOrder: {
        findMany: async () => [
          orderRow({ id: 8n, name: 'P00008', state: 'purchase' }),
          orderRow({
            id: 9n,
            name: 'P00009',
            state: 'draft',
            partner: { id: 6n, name: 'Other' },
            partnerRef: null,
            dateApprove: null,
            datePlanned: null,
            origin: null,
            note: null,
            amountUntaxed: null,
            amountTax: null,
            amountTotal: null,
            invoiceStatus: 'no',
            locked: true,
            user: null,
          }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'purchase.order',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['state', '=', 'draft']], fields: ['name', 'state', 'locked', 'user_id'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([
      { id: 9, name: 'P00009', state: 'draft', locked: true, user_id: false },
    ]);
  });

  test('name_search returns id/name pairs', async () => {
    const prisma = prismaWith({
      purchaseOrder: {
        findMany: async () => [
          orderRow({ id: 8n, name: 'P00008' }),
          orderRow({ id: 9n, name: 'P00009' }),
        ],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'name_search',
        args: [],
        kwargs: { name: 'P00009' },
      }),
    ).toEqual([[9, 'P00009']]);
  });

  test('fields_get exposes the minimal read field metadata', async () => {
    const fields = (await callModel(prismaWith({}), {
      model: 'purchase.order',
      method: 'fields_get',
      args: [['name', 'partner_id', 'date_order', 'amount_total']],
    })) as Record<string, Record<string, unknown>>;
    expect(fields.name).toMatchObject({ type: 'char', string: 'Order Reference' });
    expect(fields.partner_id).toMatchObject({ type: 'many2one', relation: 'res.partner' });
    expect(fields.date_order).toMatchObject({ type: 'datetime' });
    expect(fields.amount_total).toMatchObject({ type: 'monetary' });
  });

  test('write requires an authenticated session', async () => {
    await expect(
      callModel(prismaWith({}), {
        model: 'purchase.order',
        method: 'write',
        args: [[8], { name: 'X' }],
      }),
    ).rejects.toBeInstanceOf(ForbiddenException);
  });

  test('order_line projects its id list from purchaseOrderLines', async () => {
    const prisma = prismaWith({
      purchaseOrder: {
        findMany: async () => [orderRow({ purchaseOrderLines: [{ id: 21n }, { id: 22n }] })],
      },
    });
    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'fields_get',
        args: [['order_line'], ['type', 'string', 'relation']],
      }),
    ).toEqual({
      order_line: { type: 'one2many', string: 'Order Lines', relation: 'purchase.order.line' },
    });
    expect(
      await callModel(prisma, {
        model: 'purchase.order',
        method: 'read',
        args: [[8], ['order_line']],
      }),
    ).toEqual([{ id: 8, order_line: [21, 22] }]);
  });
});
