import { describe, expect, test } from 'bun:test';

import { callModel } from './web.orm';
import { prismaWith } from './web.spec-support';

const saleOrderRow = (overrides: Record<string, unknown> = {}) => ({
  id: 7n,
  name: 'S00001',
  state: 'sale',
  dateOrder: new Date('2026-03-10T08:30:00Z'),
  commitmentDate: new Date('2026-03-15T10:00:00Z'),
  validityDate: new Date('2026-03-20T00:00:00Z'),
  createdAt: new Date('2026-03-10T08:00:00Z'),
  clientOrderRef: 'PO-42',
  origin: 'SO-ORIGIN',
  reference: 'INV/2026/0001',
  note: '<p>Terms</p>',
  partner: { id: 5n, name: 'Alice' },
  partnerInvoice: { id: 5n, name: 'Alice' },
  partnerShipping: { id: 6n, name: 'Alice Shipping' },
  company: { id: 1n, name: 'My Company' },
  currency: { id: 2n, code: 'USD' },
  currencyRate: 1,
  pricelist: { id: 3n, name: { en_US: 'Public Pricelist' } },
  user: { id: 9n, login: 'alice', partner: { name: 'Alice Sales' } },
  team: { id: 4n, name: { en_US: 'Sales' } },
  paymentTerm: { id: 8n, name: { en_US: 'Immediate Payment' } },
  fiscalPosition: { id: 11n, name: { en_US: 'Domestic' } },
  incotermRel: { id: 12n, name: { en_US: 'EXW' } },
  incotermLocation: 'Warehouse',
  invoiceStatus: 'to invoice',
  amountUntaxed: 100,
  amountTax: 15,
  amountTotal: 115,
  locked: false,
  requireSignature: true,
  signedBy: 'Alice',
  signedOn: new Date('2026-03-11T09:00:00Z'),
  ...overrides,
});

// Odoo 20: sale.order reads through the generic model surface.
describe('sale.order adapter', () => {
  test('read projects the requested fields with Odoo names', async () => {
    const prisma = prismaWith({ saleOrder: { findMany: async () => [saleOrderRow()] } });
    expect(
      await callModel(prisma, {
        model: 'sale.order',
        method: 'read',
        args: [
          [7],
          [
            'name',
            'state',
            'partner_id',
            'company_id',
            'amount_total',
            'currency_id',
            'date_order',
          ],
        ],
      }),
    ).toEqual([
      {
        id: 7,
        name: 'S00001',
        state: 'sale',
        partner_id: [5, 'Alice'],
        company_id: [1, 'My Company'],
        amount_total: 115,
        currency_id: [2, 'USD'],
        date_order: '2026-03-10 08:30:00',
      },
    ]);
  });

  test('search_read filters the domain and projects fields', async () => {
    const prisma = prismaWith({
      saleOrder: {
        findMany: async () => [
          saleOrderRow({ id: 7n, name: 'S00001', state: 'sale' }),
          saleOrderRow({ id: 8n, name: 'S00002', state: 'draft' }),
        ],
      },
    });
    const records = (await callModel(prisma, {
      model: 'sale.order',
      method: 'search_read',
      args: [],
      kwargs: { domain: [['state', '=', 'draft']], fields: ['name', 'state'] },
    })) as Record<string, unknown>[];
    expect(records).toEqual([{ id: 8, name: 'S00002', state: 'draft' }]);
  });

  test('read exposes relations, dates and monetary values', async () => {
    const prisma = prismaWith({ saleOrder: { findMany: async () => [saleOrderRow()] } });
    const [record] = (await callModel(prisma, {
      model: 'sale.order',
      method: 'read',
      args: [
        [7],
        [
          'display_name',
          'partner_invoice_id',
          'partner_shipping_id',
          'user_id',
          'team_id',
          'pricelist_id',
          'payment_term_id',
          'fiscal_position_id',
          'incoterm',
          'incoterm_location',
          'invoice_status',
          'amount_untaxed',
          'amount_tax',
          'validity_date',
          'commitment_date',
          'create_date',
          'signed_on',
          'note',
        ],
      ],
    })) as Record<string, unknown>[];

    expect(record).toMatchObject({
      display_name: 'S00001',
      partner_invoice_id: [5, 'Alice'],
      partner_shipping_id: [6, 'Alice Shipping'],
      user_id: [9, 'Alice Sales'],
      team_id: [4, 'Sales'],
      pricelist_id: [3, 'Public Pricelist'],
      payment_term_id: [8, 'Immediate Payment'],
      fiscal_position_id: [11, 'Domestic'],
      incoterm: [12, 'EXW'],
      incoterm_location: 'Warehouse',
      invoice_status: 'to invoice',
      amount_untaxed: 100,
      amount_tax: 15,
      validity_date: '2026-03-20',
      commitment_date: '2026-03-15 10:00:00',
      create_date: '2026-03-10 08:00:00',
      signed_on: '2026-03-11 09:00:00',
      note: '<p>Terms</p>',
    });
  });

  test('fields_get exposes the minimal sale.order read surface', async () => {
    const prisma = prismaWith({});
    const fields = (await callModel(prisma, {
      model: 'sale.order',
      method: 'fields_get',
      args: [
        ['name', 'partner_id', 'amount_total', 'state'],
        ['type', 'string', 'relation'],
      ],
    })) as Record<string, Record<string, unknown>>;
    expect(fields).toEqual({
      name: { type: 'char', string: 'Order Reference' },
      partner_id: { type: 'many2one', string: 'Customer', relation: 'res.partner' },
      amount_total: { type: 'monetary', string: 'Total' },
      state: { type: 'selection', string: 'Status' },
    });
  });
});
