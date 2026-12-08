import { describe, expect, test } from 'bun:test';

import type { PrismaService } from '@odoo/pkg-db';

import {
  TaxRateVersionSplitError,
  TaxRateVersionSplitService,
} from './tax-rate-version-split.service';

import type { TaxRateVersionSplitPreview } from './tax-rate-version.types';

/**
 * No-database unit seam: validation that must fail closed before any Prisma
 * call. The stub records every client touch; these cases must make none.
 * Real-Postgres behaviour is covered by tax-rate-version.integration.ts.
 */
function serviceWithRecordingStub(): { calls: string[]; service: TaxRateVersionSplitService } {
  const calls: string[] = [];
  const client = {
    $transaction: async () => {
      calls.push('$transaction');
      throw new Error('database must not be touched');
    },
    $queryRaw: async () => {
      calls.push('$queryRaw');
      throw new Error('database must not be touched');
    },
    $executeRaw: async () => {
      calls.push('$executeRaw');
      throw new Error('database must not be touched');
    },
  };
  const service = new TaxRateVersionSplitService({ client } as unknown as PrismaService);
  return { calls, service };
}

const preview = null as unknown as TaxRateVersionSplitPreview;

describe('TaxRateVersionSplitService input validation (no database access)', () => {
  test('confirmation without confirmed:true is rejected before any database access', async () => {
    const { calls, service } = serviceWithRecordingStub();
    await expect(
      service.confirmTaxRateVersionSplit(preview, { confirmed: false } as never),
    ).rejects.toMatchObject({ code: 'confirmation_required' });
    await expect(
      service.confirmTaxRateVersionSplit(preview, undefined as never),
    ).rejects.toBeInstanceOf(TaxRateVersionSplitError);
    expect(calls).toEqual([]);
  });

  test('a confirmed call with a malformed preview is rejected before any database access', async () => {
    const { calls, service } = serviceWithRecordingStub();
    await expect(
      service.confirmTaxRateVersionSplit(preview, { confirmed: true }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    expect(calls).toEqual([]);
  });

  test('preview with non-bigint scope ids is rejected before any database access', async () => {
    const { calls, service } = serviceWithRecordingStub();
    await expect(
      service.previewTaxRateVersionSplit({
        taxId: 9101 as never,
        companyId: 9101n,
        proposed: {
          amountDecimal: '8',
          amountType: 'percent',
          effectiveFrom: '2026-07-01',
          effectiveTo: '2026-12-31',
        },
      }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    expect(calls).toEqual([]);
  });

  test('preview with a proposed amountDecimal that a JS number cannot hold exactly is rejected before any database access', async () => {
    const { calls, service } = serviceWithRecordingStub();
    await expect(
      service.previewTaxRateVersionSplit({
        taxId: 9101n,
        companyId: 9101n,
        proposed: {
          amountDecimal: '10.12345678901234567890123456789',
          amountType: 'percent',
          effectiveFrom: '2026-07-01',
          effectiveTo: '2026-12-31',
        },
      }),
    ).rejects.toMatchObject({ code: 'unrepresentable_amount' });
    expect(calls).toEqual([]);
  });
});
