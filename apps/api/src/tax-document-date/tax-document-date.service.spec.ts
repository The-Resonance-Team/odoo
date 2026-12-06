import { describe, expect, test } from 'bun:test';

import type { PrismaService } from '@odoo/pkg-db';

import { TaxDocumentDateError } from './tax-document-date.errors';
import { TaxDocumentDateService } from './tax-document-date.service';

/**
 * No-database unit seam: the service reads through Prisma and delegates to
 * the pure policy. The stub returns fixed rows or null; these cases verify
 * the read wiring, the not-found fail-closed path, and the policy
 * delegation. Real-Postgres behaviour is a fast-follow integration slice.
 */
function serviceWithStub(rows: {
  accountMove?: Record<string, unknown> | null;
  saleOrder?: Record<string, unknown> | null;
  purchaseOrder?: Record<string, unknown> | null;
}): TaxDocumentDateService {
  const client = {
    accountMove: { findUnique: async () => rows.accountMove ?? null },
    saleOrder: { findUnique: async () => rows.saleOrder ?? null },
    purchaseOrder: { findUnique: async () => rows.purchaseOrder ?? null },
  };
  return new TaxDocumentDateService({ client } as unknown as PrismaService);
}

const utcMidnight = (year: number, month: number, day: number): Date =>
  new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));

describe('TaxDocumentDateService (no database access)', () => {
  test('a missing account move fails closed', async () => {
    const service = serviceWithStub({ accountMove: null });
    await expect(service.resolveAccountMoveDate(1n)).rejects.toBeInstanceOf(TaxDocumentDateError);
    await expect(service.resolveAccountMoveDate(1n)).rejects.toMatchObject({
      code: 'document_not_found',
    });
  });

  test('a missing sale order fails closed', async () => {
    const service = serviceWithStub({ saleOrder: null });
    await expect(service.resolveSaleOrderDate(1n)).rejects.toMatchObject({
      code: 'document_not_found',
    });
  });

  test('a missing purchase order fails closed', async () => {
    const service = serviceWithStub({ purchaseOrder: null });
    await expect(service.resolvePurchaseOrderDate(1n)).rejects.toMatchObject({
      code: 'document_not_found',
    });
  });

  test('a posted invoice with no dates resolves to its accounting date', async () => {
    const service = serviceWithStub({
      accountMove: {
        moveType: 'out_invoice',
        state: 'posted',
        date: utcMidnight(2026, 1, 10),
        invoiceDate: null,
        taxableSupplyDate: null,
      },
    });
    expect(await service.resolveAccountMoveDate(1n)).toBe('2026-01-10');
  });

  test('an invoice with a taxable supply date resolves to it', async () => {
    const service = serviceWithStub({
      accountMove: {
        moveType: 'in_invoice',
        state: 'posted',
        date: utcMidnight(2026, 1, 10),
        invoiceDate: utcMidnight(2026, 2, 20),
        taxableSupplyDate: utcMidnight(2026, 3, 30),
      },
    });
    expect(await service.resolveAccountMoveDate(1n)).toBe('2026-03-30');
  });

  test('a sale order resolves its date_order in the partner timezone', async () => {
    const service = serviceWithStub({
      saleOrder: {
        dateOrder: new Date('2026-06-30T18:00:00.000Z'),
        partner: { timezone: 'Asia/Ho_Chi_Minh' },
      },
    });
    // 2026-06-30T18:00Z is 2026-07-01 01:00 in ICT.
    expect(await service.resolveSaleOrderDate(1n)).toBe('2026-07-01');
  });

  test('a purchase order with no partner timezone resolves in UTC', async () => {
    const service = serviceWithStub({
      purchaseOrder: {
        dateOrder: new Date('2026-06-30T18:00:00.000Z'),
        partner: { timezone: null },
      },
    });
    expect(await service.resolvePurchaseOrderDate(1n)).toBe('2026-06-30');
  });

  test('a purchase order with no partner relation resolves in UTC', async () => {
    const service = serviceWithStub({
      purchaseOrder: {
        dateOrder: new Date('2026-06-30T18:00:00.000Z'),
        partner: null,
      },
    });
    expect(await service.resolvePurchaseOrderDate(1n)).toBe('2026-06-30');
  });
});
